import { Router, Response } from 'express';
import { authenticate, AuthRequest } from '../middleware/auth';
import { authorize } from '../middleware/authorize';
import { calendarService } from '../services/calendarService';
import { param, validationResult } from 'express-validator';

const router = Router();

/**
 * GET /api/calendar/:year/:month - Get month status and dates
 * Requirements: 10.1, 15.1
 */
router.get(
  '/:year/:month',
  authenticate,
  [
    param('year').isInt({ min: 2020, max: 2100 }).withMessage('Ano inválido'),
    param('month').isInt({ min: 1, max: 12 }).withMessage('Mês inválido'),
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

      const year = parseInt(req.params.year);
      const month = parseInt(req.params.month);

      // Get month status
      const monthStatus = await calendarService.getMonthStatus(year, month);

      // Calculate dates for the month with ala information
      const firstDay = new Date(year, month - 1, 1);
      const lastDay = new Date(year, month, 0);
      const dates: Array<{ date: string; ala: number; dayOfWeek: number }> = [];

      const currentDate = new Date(firstDay);
      while (currentDate <= lastDay) {
        const ala = calendarService.calculateAlaForDate(currentDate);
        dates.push({
          date: currentDate.toISOString().split('T')[0],
          ala,
          dayOfWeek: currentDate.getDay(),
        });
        currentDate.setDate(currentDate.getDate() + 1);
      }

      res.json({
        monthStatus,
        dates,
      });
    } catch (error) {
      console.error('Get calendar error:', error);
      res.status(500).json({
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Erro ao buscar calendário',
          timestamp: new Date().toISOString(),
        },
      });
    }
  }
);

/**
 * PUT /api/calendar/:year/:month/status - Lock/unlock month (escalante only)
 * Requirements: 10.2, 10.3
 */
router.put(
  '/:year/:month/status',
  authenticate,
  authorize('ADMIN', 'SUPERADMIN'),
  [
    param('year').isInt({ min: 2020, max: 2100 }).withMessage('Ano inválido'),
    param('month').isInt({ min: 1, max: 12 }).withMessage('Mês inválido'),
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

      const year = parseInt(req.params.year);
      const month = parseInt(req.params.month);
      const { status } = req.body;

      if (!status || (status !== 'open' && status !== 'locked')) {
        res.status(400).json({
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Status deve ser "open" ou "locked"',
            timestamp: new Date().toISOString(),
          },
        });
        return;
      }

      const escalanteId = req.user!.id;

      const monthStatus = await calendarService.setMonthStatus(
        year,
        month,
        status,
        escalanteId
      );

      res.json(monthStatus);
    } catch (error) {
      console.error('Update month status error:', error);
      res.status(500).json({
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Erro ao atualizar status do mês',
          timestamp: new Date().toISOString(),
        },
      });
    }
  }
);

/**
 * GET /api/calendar/ala/:date - Calculate ala for specific date
 * Requirements: 15.1
 */
router.get(
  '/ala/:date',
  authenticate,
  [
    param('date')
      .matches(/^\d{4}-\d{2}-\d{2}$/)
      .withMessage('Data deve estar no formato YYYY-MM-DD'),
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

      const dateStr = req.params.date;
      const date = new Date(dateStr + 'T00:00:00.000Z');

      if (isNaN(date.getTime())) {
        res.status(400).json({
          error: {
            code: 'INVALID_DATE',
            message: 'Data inválida',
            timestamp: new Date().toISOString(),
          },
        });
        return;
      }

      const ala = calendarService.calculateAlaForDate(date);

      res.json({
        date: dateStr,
        ala,
      });
    } catch (error) {
      console.error('Calculate ala error:', error);
      res.status(500).json({
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Erro ao calcular ala',
          timestamp: new Date().toISOString(),
        },
      });
    }
  }
);

/**
 * GET /api/calendar/user/:userId/dates - Get service dates for user
 * Requirements: 15.1
 */
router.get(
  '/user/:userId/dates',
  authenticate,
  [
    param('userId').isInt().withMessage('ID do usuário deve ser um número inteiro'),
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

      const userId = parseInt(req.params.userId);
      const { startDate, endDate } = req.query;

      // Validate query parameters
      if (!startDate || !endDate) {
        res.status(400).json({
          error: {
            code: 'VALIDATION_ERROR',
            message: 'startDate e endDate são obrigatórios',
            timestamp: new Date().toISOString(),
          },
        });
        return;
      }

      const start = new Date(startDate as string);
      const end = new Date(endDate as string);

      if (isNaN(start.getTime()) || isNaN(end.getTime())) {
        res.status(400).json({
          error: {
            code: 'INVALID_DATE',
            message: 'Datas inválidas',
            timestamp: new Date().toISOString(),
          },
        });
        return;
      }

      if (start > end) {
        res.status(400).json({
          error: {
            code: 'INVALID_DATE_RANGE',
            message: 'Data inicial deve ser anterior à data final',
            timestamp: new Date().toISOString(),
          },
        });
        return;
      }

      // Users can only see their own dates unless they're admin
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

      const serviceDates = await calendarService.getServiceDatesForUser(
        userId,
        start,
        end
      );

      res.json({
        userId,
        startDate: start.toISOString().split('T')[0],
        endDate: end.toISOString().split('T')[0],
        dates: serviceDates.map(d => d.toISOString().split('T')[0]),
      });
    } catch (error) {
      console.error('Get service dates error:', error);
      res.status(500).json({
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Erro ao buscar datas de serviço',
          timestamp: new Date().toISOString(),
        },
      });
    }
  }
);

export default router;
