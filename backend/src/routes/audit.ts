import { Router, Response } from 'express';
import { authenticate, AuthRequest } from '../middleware/auth';
import { authorize } from '../middleware/authorize';
import { auditService } from '../services/auditService';
import { query, validationResult } from 'express-validator';

const router = Router();

/**
 * GET /api/audit - List audit logs (admin only)
 * Requirements: 12.5
 * 
 * Query parameters:
 * - page: Page number (default: 1)
 * - pageSize: Items per page (default: 50)
 * - userId: Filter by user ID
 * - actionType: Filter by action type
 * - entityType: Filter by entity type
 * - entityId: Filter by entity ID
 * - startDate: Filter by start date (ISO format)
 * - endDate: Filter by end date (ISO format)
 */
router.get(
  '/',
  authenticate,
  authorize('ADMIN', 'SUPERADMIN'),
  [
    query('page').optional().isInt({ min: 1 }).withMessage('Page deve ser um número inteiro positivo'),
    query('pageSize').optional().isInt({ min: 1, max: 100 }).withMessage('PageSize deve estar entre 1 e 100'),
    query('userId').optional().isInt().withMessage('UserId deve ser um número inteiro'),
    query('actionType').optional().isString().withMessage('ActionType deve ser uma string'),
    query('entityType').optional().isString().withMessage('EntityType deve ser uma string'),
    query('entityId').optional().isInt().withMessage('EntityId deve ser um número inteiro'),
    query('startDate').optional().isISO8601().withMessage('StartDate deve estar no formato ISO 8601'),
    query('endDate').optional().isISO8601().withMessage('EndDate deve estar no formato ISO 8601'),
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

      const page = req.query.page ? parseInt(req.query.page as string) : 1;
      const pageSize = req.query.pageSize ? parseInt(req.query.pageSize as string) : 50;

      const filters: any = {};
      
      if (req.query.userId) {
        filters.userId = parseInt(req.query.userId as string);
      }
      
      if (req.query.actionType) {
        filters.actionType = req.query.actionType as string;
      }
      
      if (req.query.entityType) {
        filters.entityType = req.query.entityType as string;
      }
      
      if (req.query.entityId) {
        filters.entityId = parseInt(req.query.entityId as string);
      }
      
      if (req.query.startDate) {
        filters.startDate = new Date(req.query.startDate as string);
      }
      
      if (req.query.endDate) {
        filters.endDate = new Date(req.query.endDate as string);
      }

      const result = await auditService.queryLogs({
        filters,
        page,
        pageSize,
      });

      res.json(result);
    } catch (error) {
      console.error('Error fetching audit logs:', error);
      res.status(500).json({
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Erro ao buscar logs de auditoria',
          timestamp: new Date().toISOString(),
        },
      });
    }
  }
);

export default router;
