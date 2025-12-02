import { Response, NextFunction } from 'express';
import { AuthRequest } from './auth';

/**
 * Middleware to check if user has required role(s)
 * @param roles - Array of allowed roles or single role
 */
export const authorize = (...roles: string[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({
        error: {
          code: 'UNAUTHORIZED',
          message: 'Usuário não autenticado',
          timestamp: new Date().toISOString(),
        },
      });
      return;
    }

    const userRole = req.user.role.toUpperCase();
    const allowedRoles = roles.map(r => r.toUpperCase());

    if (!allowedRoles.includes(userRole)) {
      res.status(403).json({
        error: {
          code: 'FORBIDDEN',
          message: 'Acesso negado. Permissões insuficientes.',
          timestamp: new Date().toISOString(),
        },
      });
      return;
    }

    next();
  };
};
