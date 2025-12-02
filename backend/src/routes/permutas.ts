import { Router, Response } from 'express';
import { authenticate, AuthRequest } from '../middleware/auth';
import { authorize } from '../middleware/authorize';
import { body, query, param, validationResult } from 'express-validator';
import { permutaService } from '../services/permutaService';
import { documentService } from '../services/documentService';
import { PermutaType } from '@prisma/client';
// @ts-ignore - multer types are installed but not being recognized
import multer from 'multer';

// Extend AuthRequest to include file from multer
interface AuthRequestWithFile extends AuthRequest {
  file?: {
    originalname: string;
    mimetype: string;
    size: number;
    buffer: Buffer;
  };
}

const router = Router();

// Configure multer for file uploads (in-memory storage)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB
  },
});

/**
 * POST /api/permutas - Create a new permuta
 * Requirements: 6.1, 6.3, 6.4
 */
router.post(
  '/',
  authenticate,
  [
    body('dateOut')
      .notEmpty()
      .withMessage('Data de saída é obrigatória')
      .isISO8601()
      .withMessage('Data de saída inválida')
      .custom((value) => {
        // Strict date validation - check if the date string matches the parsed date
        const date = new Date(value);
        if (isNaN(date.getTime())) return false;
        // Check if the input date matches the parsed date (prevents "2024-02-30" -> "2024-03-01")
        const isoString = date.toISOString().split('T')[0];
        const inputDate = value.split('T')[0];
        return isoString === inputDate;
      })
      .withMessage('Data de saída inválida'),
    body('dateIn')
      .notEmpty()
      .withMessage('Data de entrada é obrigatória')
      .isISO8601()
      .withMessage('Data de entrada inválida')
      .custom((value) => {
        // Strict date validation - check if the date string matches the parsed date
        const date = new Date(value);
        if (isNaN(date.getTime())) return false;
        // Check if the input date matches the parsed date (prevents "2024-02-30" -> "2024-03-01")
        const isoString = date.toISOString().split('T')[0];
        const inputDate = value.split('T')[0];
        return isoString === inputDate;
      })
      .withMessage('Data de entrada inválida'),
    body('substituteId')
      .optional()
      .isInt({ min: 1 })
      .withMessage('ID do substituto inválido'),
    body('permutaType')
      .optional()
      .isIn(['SERVICO_24H', 'EXPEDIENTE'])
      .withMessage('Tipo de permuta inválido'),
  ],
  async (req: AuthRequest, res: Response) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        res.status(400).json({
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Dados inválidos',
            details: errors.array(),
            timestamp: new Date().toISOString(),
          },
        });
        return;
      }

      const { dateOut, dateIn, substituteId, permutaType } = req.body;
      const requesterId = req.user!.id;

      const permuta = await permutaService.createPermuta({
        requesterId,
        substituteId: substituteId ? parseInt(substituteId) : undefined,
        dateOut: new Date(dateOut),
        dateIn: new Date(dateIn),
        permutaType: permutaType as PermutaType,
      });

      res.status(201).json(permuta);
    } catch (error) {
      console.error('Create permuta error:', error);
      const errorMessage = error instanceof Error ? error.message : 'Erro ao criar permuta';
      res.status(400).json({
        error: {
          code: 'PERMUTA_CREATION_FAILED',
          message: errorMessage,
          timestamp: new Date().toISOString(),
        },
      });
    }
  }
);

/**
 * GET /api/permutas - List permutas with filters
 * Requirements: 7.1, 11.1, 11.2, 11.3, 11.4
 */
router.get(
  '/',
  authenticate,
  [
    query('status')
      .optional()
      .isString()
      .withMessage('Status inválido')
      .custom((value) => typeof value === 'string')
      .withMessage('Status deve ser uma string'),
    query('requesterId')
      .optional()
      .custom((value) => value === undefined || (Number.isInteger(Number(value)) && Number(value) > 0))
      .withMessage('ID do solicitante inválido'),
    query('substituteId')
      .optional()
      .custom((value) => value === undefined || (Number.isInteger(Number(value)) && Number(value) > 0))
      .withMessage('ID do substituto inválido'),
    query('dateOut').optional().isISO8601().withMessage('Data de saída inválida'),
    query('dateIn').optional().isISO8601().withMessage('Data de entrada inválida'),
    query('year')
      .optional()
      .custom((value) => value === undefined || (Number.isInteger(Number(value)) && Number(value) >= 2000))
      .withMessage('Ano inválido'),
    query('month')
      .optional()
      .custom((value) => value === undefined || (Number.isInteger(Number(value)) && Number(value) >= 1 && Number(value) <= 12))
      .withMessage('Mês inválido'),
    query('scope')
      .optional()
      .isIn(['minhas', 'todas', 'pendentes'])
      .withMessage('Escopo inválido'),
  ],
  async (req: AuthRequest, res: Response) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        res.status(400).json({
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Parâmetros inválidos',
            details: errors.array(),
            timestamp: new Date().toISOString(),
          },
        });
        return;
      }

      const userId = req.user!.id;
      const {
        status,
        requesterId,
        substituteId,
        dateOut,
        dateIn,
        year,
        month,
        scope,
      } = req.query;

      // Build filters based on scope
      let filters: any = {};

      if (scope === 'minhas') {
        // Show only permutas where user is involved (Requirement 11.3)
        filters.userId = userId;
      } else if (scope === 'pendentes') {
        // Show only pending permutas (Requirement 7.1)
        filters.status = 'PENDENTE_SUBSTITUTO';
      }

      // Apply additional filters
      if (status) filters.status = status as string;
      if (requesterId) filters.requesterId = parseInt(requesterId as string);
      if (substituteId) filters.substituteId = parseInt(substituteId as string);
      if (dateOut) filters.dateOut = new Date(dateOut as string);
      if (dateIn) filters.dateIn = new Date(dateIn as string);
      if (year) filters.year = parseInt(year as string);
      if (month) filters.month = parseInt(month as string);

      const permutas = await permutaService.filterPermutas(filters);

      // If scope is 'minhas', filter on the result set
      let filteredPermutas = permutas;
      if (scope === 'minhas') {
        filteredPermutas = permutas.filter(
          p => p.requesterId === userId || p.substituteId === userId
        );
      }

      res.json(filteredPermutas);
    } catch (error) {
      console.error('List permutas error:', error);
      res.status(500).json({
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Erro ao listar permutas',
          timestamp: new Date().toISOString(),
        },
      });
    }
  }
);

/**
 * GET /api/permutas/:id - Get specific permuta
 * Requirements: 6.1
 */
router.get(
  '/:id',
  authenticate,
  [
    param('id')
      .notEmpty()
      .withMessage('ID é obrigatório')
      .isInt({ min: 1 })
      .withMessage('ID inválido')
  ],
  async (req: AuthRequest, res: Response) => {
    try {
      // Check if ID is empty before validation
      if (!req.params.id || req.params.id.trim() === '') {
        res.status(400).json({
          error: {
            code: 'VALIDATION_ERROR',
            message: 'ID é obrigatório',
            timestamp: new Date().toISOString(),
          },
        });
        return;
      }

      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        res.status(400).json({
          error: {
            code: 'VALIDATION_ERROR',
            message: 'ID inválido',
            details: errors.array(),
            timestamp: new Date().toISOString(),
          },
        });
        return;
      }

      const permutaId = parseInt(req.params.id);
      const permuta = await permutaService.getPermutaById(permutaId);

      if (!permuta) {
        res.status(404).json({
          error: {
            code: 'PERMUTA_NOT_FOUND',
            message: 'Permuta não encontrada',
            timestamp: new Date().toISOString(),
          },
        });
        return;
      }

      res.json(permuta);
    } catch (error) {
      console.error('Get permuta error:', error);
      res.status(500).json({
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Erro ao buscar permuta',
          timestamp: new Date().toISOString(),
        },
      });
    }
  }
);

/**
 * POST /api/permutas/:id/volunteer - Volunteer as substitute
 * Requirements: 7.1, 7.2
 */
router.post(
  '/:id/volunteer',
  authenticate,
  [
    param('id')
      .notEmpty()
      .withMessage('ID é obrigatório')
      .isInt({ min: 1 })
      .withMessage('ID inválido')
  ],
  async (req: AuthRequest, res: Response) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        res.status(400).json({
          error: {
            code: 'VALIDATION_ERROR',
            message: 'ID inválido',
            details: errors.array(),
            timestamp: new Date().toISOString(),
          },
        });
        return;
      }

      const permutaId = parseInt(req.params.id);
      const userId = req.user!.id;

      const permuta = await permutaService.volunteerAsSubstitute(permutaId, userId);

      res.json(permuta);
    } catch (error) {
      console.error('Volunteer error:', error);
      const errorMessage = error instanceof Error ? error.message : 'Erro ao voluntariar-se';
      res.status(400).json({
        error: {
          code: 'VOLUNTEER_FAILED',
          message: errorMessage,
          timestamp: new Date().toISOString(),
        },
      });
    }
  }
);

/**
 * POST /api/permutas/:id/sign - Upload signed document
 * Requirements: 8.1, 8.4
 */
router.post(
  '/:id/sign',
  authenticate,
  upload.single('document'),
  [
    param('id')
      .notEmpty()
      .withMessage('ID é obrigatório')
      .isInt({ min: 1 })
      .withMessage('ID inválido')
  ],
  async (req: AuthRequestWithFile, res: Response) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        res.status(400).json({
          error: {
            code: 'VALIDATION_ERROR',
            message: 'ID inválido',
            details: errors.array(),
            timestamp: new Date().toISOString(),
          },
        });
        return;
      }

      if (!req.file) {
        res.status(400).json({
          error: {
            code: 'FILE_REQUIRED',
            message: 'Arquivo é obrigatório',
            timestamp: new Date().toISOString(),
          },
        });
        return;
      }

      const permutaId = parseInt(req.params.id);
      const userId = req.user!.id;

      // Get permuta to check status and user involvement
      const permuta = await permutaService.getPermutaById(permutaId);
      if (!permuta) {
        res.status(404).json({
          error: {
            code: 'PERMUTA_NOT_FOUND',
            message: 'Permuta não encontrada',
            timestamp: new Date().toISOString(),
          },
        });
        return;
      }

      // Check if user is involved in the permuta
      if (permuta.requesterId !== userId && permuta.substituteId !== userId) {
        res.status(403).json({
          error: {
            code: 'FORBIDDEN',
            message: 'Você não está envolvido nesta permuta',
            timestamp: new Date().toISOString(),
          },
        });
        return;
      }

      // Store document
      const documentUrl = await documentService.storeDocument(
        permutaId,
        {
          originalname: req.file.originalname,
          mimetype: req.file.mimetype,
          size: req.file.size,
          buffer: req.file.buffer,
        },
        userId
      );

      // Determine next status based on who signed
      let newStatus = permuta.status;
      if (userId === permuta.requesterId) {
        // Requester signed
        if (permuta.status === 'AGUARDANDO_ASSINATURA_SOLICITANTE') {
          newStatus = 'AGUARDANDO_ASSINATURA_SUBSTITUTO' as any;
        }
      } else if (userId === permuta.substituteId) {
        // Substitute signed
        if (permuta.status === 'AGUARDANDO_ASSINATURA_SUBSTITUTO') {
          newStatus = 'AGUARDANDO_HOMOLOGACAO' as any;
        }
      }

      // Update status if changed
      if (newStatus !== permuta.status) {
        await permutaService.updateStatus(permutaId, newStatus, userId);
      }

      res.json({
        message: 'Documento enviado com sucesso',
        documentUrl,
      });
    } catch (error) {
      console.error('Sign document error:', error);
      const errorMessage = error instanceof Error ? error.message : 'Erro ao enviar documento';
      res.status(400).json({
        error: {
          code: 'SIGN_FAILED',
          message: errorMessage,
          timestamp: new Date().toISOString(),
        },
      });
    }
  }
);

/**
 * POST /api/permutas/:id/homologate - Homologate permuta (escalante only)
 * Requirements: 9.2
 */
router.post(
  '/:id/homologate',
  authenticate,
  authorize('ADMIN', 'SUPERADMIN'),
  [
    param('id')
      .notEmpty()
      .withMessage('ID é obrigatório')
      .isInt({ min: 1 })
      .withMessage('ID inválido')
  ],
  async (req: AuthRequest, res: Response) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        res.status(400).json({
          error: {
            code: 'VALIDATION_ERROR',
            message: 'ID inválido',
            details: errors.array(),
            timestamp: new Date().toISOString(),
          },
        });
        return;
      }

      const permutaId = parseInt(req.params.id);
      const escalanteId = req.user!.id;

      const permuta = await permutaService.homologate(permutaId, escalanteId);

      res.json(permuta);
    } catch (error) {
      console.error('Homologate error:', error);
      const errorMessage = error instanceof Error ? error.message : 'Erro ao homologar permuta';
      res.status(400).json({
        error: {
          code: 'HOMOLOGATE_FAILED',
          message: errorMessage,
          timestamp: new Date().toISOString(),
        },
      });
    }
  }
);

/**
 * GET /api/permutas/:id/history - Get permuta history
 * Requirements: 13.1
 */
router.get(
  '/:id/history',
  authenticate,
  [
    param('id')
      .notEmpty()
      .withMessage('ID é obrigatório')
      .isInt({ min: 1 })
      .withMessage('ID inválido')
  ],
  async (req: AuthRequest, res: Response) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        res.status(400).json({
          error: {
            code: 'VALIDATION_ERROR',
            message: 'ID inválido',
            details: errors.array(),
            timestamp: new Date().toISOString(),
          },
        });
        return;
      }

      const permutaId = parseInt(req.params.id);

      // Check if permuta exists
      const permuta = await permutaService.getPermutaById(permutaId);
      if (!permuta) {
        res.status(404).json({
          error: {
            code: 'PERMUTA_NOT_FOUND',
            message: 'Permuta não encontrada',
            timestamp: new Date().toISOString(),
          },
        });
        return;
      }

      const history = await permutaService.getHistory(permutaId);

      res.json(history);
    } catch (error) {
      console.error('Get history error:', error);
      res.status(500).json({
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Erro ao buscar histórico',
          timestamp: new Date().toISOString(),
        },
      });
    }
  }
);

/**
 * GET /api/permutas/:id/document - Download PDF document
 * Requirements: 8.1
 */
router.get(
  '/:id/document',
  authenticate,
  [
    param('id')
      .notEmpty()
      .withMessage('ID é obrigatório')
      .isInt({ min: 1 })
      .withMessage('ID inválido')
  ],
  async (req: AuthRequest, res: Response) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        res.status(400).json({
          error: {
            code: 'VALIDATION_ERROR',
            message: 'ID inválido',
            details: errors.array(),
            timestamp: new Date().toISOString(),
          },
        });
        return;
      }

      const permutaId = parseInt(req.params.id);

      // Check if permuta exists
      const permuta = await permutaService.getPermutaById(permutaId);
      if (!permuta) {
        res.status(404).json({
          error: {
            code: 'PERMUTA_NOT_FOUND',
            message: 'Permuta não encontrada',
            timestamp: new Date().toISOString(),
          },
        });
        return;
      }

      // Generate PDF
      const pdfBuffer = await documentService.generatePermutaPDF(permutaId);

      // Set headers for PDF download
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="permuta_${permutaId}.pdf"`
      );
      res.setHeader('Content-Length', pdfBuffer.length);

      res.send(pdfBuffer);
    } catch (error) {
      console.error('Download document error:', error);
      const errorMessage = error instanceof Error ? error.message : 'Erro ao gerar documento';
      res.status(500).json({
        error: {
          code: 'DOCUMENT_GENERATION_FAILED',
          message: errorMessage,
          timestamp: new Date().toISOString(),
        },
      });
    }
  }
);

export default router;
