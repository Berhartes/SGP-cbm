import { Router, Response } from 'express';
import { authenticate, AuthRequest } from '../middleware/auth';
import { NotificationService } from '../services/notificationService';
import { param, validationResult } from 'express-validator';

const router = Router();
const notificationService = new NotificationService();

/**
 * GET /api/notifications - Get notifications for the current user
 * Requirements: 16.1
 * 
 * Query parameters:
 * - unreadOnly: If true, return only unread notifications (default: false)
 */
router.get(
  '/',
  authenticate,
  async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.user!.id;
      const unreadOnly = req.query.unreadOnly === 'true';

      let notifications;
      if (unreadOnly) {
        notifications = await notificationService.getUnreadNotifications(userId);
      } else {
        notifications = await notificationService.getAllNotifications(userId);
      }

      // Also include unread count
      const unreadCount = await notificationService.getUnreadCount(userId);

      res.json({
        notifications,
        unreadCount,
      });
    } catch (error) {
      console.error('Error fetching notifications:', error);
      res.status(500).json({
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Erro ao buscar notificações',
          timestamp: new Date().toISOString(),
        },
      });
    }
  }
);

/**
 * PUT /api/notifications/:id/read - Mark notification as read
 * Requirements: 16.1
 */
router.put(
  '/:id/read',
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

      const notificationId = parseInt(req.params.id);
      const userId = req.user!.id;

      // First, get the notification to verify ownership
      const notifications = await notificationService.getAllNotifications(userId);
      const notification = notifications.find(n => n.id === notificationId);

      if (!notification) {
        res.status(404).json({
          error: {
            code: 'NOTIFICATION_NOT_FOUND',
            message: 'Notificação não encontrada',
            timestamp: new Date().toISOString(),
          },
        });
        return;
      }

      // Verify the notification belongs to the requesting user
      if (notification.userId !== userId) {
        res.status(403).json({
          error: {
            code: 'FORBIDDEN',
            message: 'Acesso negado',
            timestamp: new Date().toISOString(),
          },
        });
        return;
      }

      const updatedNotification = await notificationService.markAsRead(notificationId);

      res.json(updatedNotification);
    } catch (error) {
      console.error('Error marking notification as read:', error);
      res.status(500).json({
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Erro ao marcar notificação como lida',
          timestamp: new Date().toISOString(),
        },
      });
    }
  }
);

/**
 * PUT /api/notifications/read-all - Mark all notifications as read for current user
 * Requirements: 16.1
 */
router.put(
  '/read-all',
  authenticate,
  async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.user!.id;

      const count = await notificationService.markAllAsRead(userId);

      res.json({
        message: 'Todas as notificações foram marcadas como lidas',
        count,
      });
    } catch (error) {
      console.error('Error marking all notifications as read:', error);
      res.status(500).json({
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Erro ao marcar todas as notificações como lidas',
          timestamp: new Date().toISOString(),
        },
      });
    }
  }
);

export default router;
