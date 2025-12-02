import { Router, Request, Response } from 'express';
import { authenticate, AuthRequest } from '../middleware/auth';
import { authService } from '../services/authService';
import { body, validationResult } from 'express-validator';
import { authRateLimiter, sensitiveOperationRateLimiter } from '../middleware/security';

const router = Router();

/**
 * POST /api/auth/login - Authenticate user
 * Requirements: 1.1, 1.2
 */
router.post(
  '/login',
  authRateLimiter,
  [
    body('rg').notEmpty().withMessage('RG é obrigatório'),
    body('password').notEmpty().withMessage('Senha é obrigatória'),
  ],
  async (req: Request, res: Response) => {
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

      const { rg, password } = req.body;
      const ipAddress = req.ip || req.socket.remoteAddress;
      const userAgent = req.headers['user-agent'];

      const result = await authService.authenticate(
        rg,
        password,
        ipAddress,
        userAgent
      );

      if (!result.success) {
        res.status(401).json({
          error: {
            code: 'AUTHENTICATION_FAILED',
            message: result.message || 'Falha na autenticação',
            timestamp: new Date().toISOString(),
          },
        });
        return;
      }

      res.json({
        user: result.user,
        token: result.token,
      });
    } catch (error) {
      console.error('Login error:', error);
      res.status(500).json({
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Erro ao processar login',
          timestamp: new Date().toISOString(),
        },
      });
    }
  }
);

/**
 * POST /api/auth/logout - Invalidate session
 * Requirements: 1.4
 */
router.post('/logout', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const token = req.headers.authorization?.replace('Bearer ', '') || '';
    const userId = req.user!.id;
    const ipAddress = req.ip || req.socket.remoteAddress;

    await authService.logout(token, userId, ipAddress);

    res.json({
      message: 'Logout realizado com sucesso',
    });
  } catch (error) {
    console.error('Logout error:', error);
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Erro ao processar logout',
        timestamp: new Date().toISOString(),
      },
    });
  }
});

/**
 * POST /api/auth/change-password - Change user password
 * Requirements: 2.2
 */
router.post(
  '/change-password',
  authenticate,
  sensitiveOperationRateLimiter,
  [
    body('currentPassword').notEmpty().withMessage('Senha atual é obrigatória'),
    body('newPassword')
      .notEmpty()
      .withMessage('Nova senha é obrigatória')
      .isLength({ min: 8 })
      .withMessage('A senha deve ter pelo menos 8 caracteres')
      .matches(/[a-zA-Z]/)
      .withMessage('A senha deve conter pelo menos uma letra')
      .matches(/[0-9]/)
      .withMessage('A senha deve conter pelo menos um número'),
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

      const { currentPassword, newPassword } = req.body;
      const userId = req.user!.id;

      const result = await authService.changePassword(
        userId,
        currentPassword,
        newPassword
      );

      if (!result.success) {
        res.status(400).json({
          error: {
            code: 'PASSWORD_CHANGE_FAILED',
            message: result.message,
            timestamp: new Date().toISOString(),
          },
        });
        return;
      }

      res.json({
        message: result.message,
      });
    } catch (error) {
      console.error('Password change error:', error);
      res.status(500).json({
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Erro ao alterar senha',
          timestamp: new Date().toISOString(),
        },
      });
    }
  }
);

/**
 * POST /api/auth/recover-password - Recover password
 * Requirements: 2.4
 */
router.post(
  '/recover-password',
  authRateLimiter,
  [
    body('rg').notEmpty().withMessage('RG é obrigatório'),
    body('cpf').notEmpty().withMessage('CPF é obrigatório'),
    body('matricula').notEmpty().withMessage('Matrícula é obrigatória'),
  ],
  async (req: Request, res: Response) => {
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

      const { rg, cpf, matricula } = req.body;

      const result = await authService.recoverPassword(rg, cpf, matricula);

      if (!result.success) {
        res.status(400).json({
          error: {
            code: 'RECOVERY_FAILED',
            message: result.message,
            timestamp: new Date().toISOString(),
          },
        });
        return;
      }

      res.json({
        message: result.message,
        temporaryPassword: result.temporaryPassword,
      });
    } catch (error) {
      console.error('Password recovery error:', error);
      res.status(500).json({
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Erro ao recuperar senha',
          timestamp: new Date().toISOString(),
        },
      });
    }
  }
);

/**
 * GET /api/auth/me - Get current user
 * Requirements: 1.4
 */
router.get('/me', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    
    // Get fresh user data from database
    const { userService } = await import('../services/userService');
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

    res.json(user);
  } catch (error) {
    console.error('Get current user error:', error);
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Erro ao buscar usuário',
        timestamp: new Date().toISOString(),
      },
    });
  }
});

export default router;
