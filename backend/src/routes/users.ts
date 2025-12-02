import { Router, Response } from 'express';
import { authenticate, AuthRequest } from '../middleware/auth';
import { authorize } from '../middleware/authorize';
import { userService } from '../services/userService';
import { body, param, validationResult } from 'express-validator';
import { Ala, UserRole } from '@prisma/client';

const router = Router();

/**
 * GET /api/users - List all users (admin only)
 * Requirements: 5.1
 */
router.get(
  '/',
  authenticate,
  authorize('ADMIN', 'SUPERADMIN'),
  async (_req: AuthRequest, res: Response) => {
    try {
      const users = await userService.getAllUsers();
      res.json(users);
    } catch (error) {
      res.status(500).json({
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Erro ao buscar usuários',
          timestamp: new Date().toISOString(),
        },
      });
    }
  }
);

/**
 * GET /api/users/:id - Get specific user
 */
router.get(
  '/:id',
  authenticate,
  param('id').isInt().withMessage('ID deve ser um número inteiro'),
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

      const userId = parseInt(req.params.id);
      const user = await userService.getUserById(userId);

      if (!user) {
        res.status(404).json({
          error: {
            code: 'USER_NOT_FOUND',
            message: 'Usuário não encontrado',
            timestamp: new Date().toISOString(),
          },
        });
        return;
      }

      // Users can only see their own data unless they're admin
      const requestingUser = req.user!;
      const isAdmin = ['ADMIN', 'SUPERADMIN'].includes(requestingUser.role.toUpperCase());
      
      if (!isAdmin && requestingUser.id !== userId) {
        res.status(403).json({
          error: {
            code: 'FORBIDDEN',
            message: 'Acesso negado',
            timestamp: new Date().toISOString(),
          },
        });
        return;
      }

      res.json(user);
    } catch (error) {
      res.status(500).json({
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Erro ao buscar usuário',
          timestamp: new Date().toISOString(),
        },
      });
    }
  }
);

/**
 * POST /api/users - Create new user (admin only)
 * Requirements: 5.1
 */
router.post(
  '/',
  authenticate,
  authorize('ADMIN', 'SUPERADMIN'),
  [
    body('rg').notEmpty().withMessage('RG é obrigatório'),
    body('cpf').notEmpty().withMessage('CPF é obrigatório'),
    body('password').notEmpty().withMessage('Senha é obrigatória'),
    body('name').notEmpty().withMessage('Nome é obrigatório'),
    body('matricula').notEmpty().withMessage('Matrícula é obrigatória'),
    body('ala').isIn(['ALA_1', 'ALA_2', 'ALA_3', 'ALA_4', 'EXPEDIENTE']).withMessage('Ala inválida'),
    body('role').optional().isIn(['USER', 'ADMIN', 'SUPERADMIN']).withMessage('Role inválida'),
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

      const { rg, cpf, password, name, matricula, ala, role } = req.body;

      // Check if user already exists
      const existingUser = await userService.getUserByRG(rg);
      if (existingUser) {
        res.status(409).json({
          error: {
            code: 'USER_EXISTS',
            message: 'Usuário com este RG já existe',
            timestamp: new Date().toISOString(),
          },
        });
        return;
      }

      const newUser = await userService.createUser({
        rg,
        cpf,
        password,
        name,
        matricula,
        ala: ala as Ala,
        role: role as UserRole | undefined,
      });

      res.status(201).json(newUser);
    } catch (error) {
      res.status(500).json({
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Erro ao criar usuário',
          timestamp: new Date().toISOString(),
        },
      });
    }
  }
);

/**
 * PUT /api/users/:id/role - Update user role (superadmin only)
 * Requirements: 5.2, 5.3
 */
router.put(
  '/:id/role',
  authenticate,
  authorize('SUPERADMIN'),
  [
    param('id').isInt().withMessage('ID deve ser um número inteiro'),
    body('role').isIn(['USER', 'ADMIN', 'SUPERADMIN']).withMessage('Role inválida'),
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

      const userId = parseInt(req.params.id);
      const { role } = req.body;
      const updatedBy = req.user!.id;

      const updatedUser = await userService.updateUserRole(
        userId,
        role as UserRole,
        updatedBy
      );

      res.json(updatedUser);
    } catch (error) {
      if (error instanceof Error && error.message === 'Usuário não encontrado') {
        res.status(404).json({
          error: {
            code: 'USER_NOT_FOUND',
            message: 'Usuário não encontrado',
            timestamp: new Date().toISOString(),
          },
        });
        return;
      }

      res.status(500).json({
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Erro ao atualizar role do usuário',
          timestamp: new Date().toISOString(),
        },
      });
    }
  }
);

/**
 * GET /api/users/ala/:ala - List users by ala
 */
router.get(
  '/ala/:ala',
  authenticate,
  param('ala').isIn(['ALA_1', 'ALA_2', 'ALA_3', 'ALA_4', 'EXPEDIENTE']).withMessage('Ala inválida'),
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

      const ala = req.params.ala as Ala;
      const users = await userService.getUsersByAla(ala);

      res.json(users);
    } catch (error) {
      res.status(500).json({
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Erro ao buscar usuários por ala',
          timestamp: new Date().toISOString(),
        },
      });
    }
  }
);

export default router;
