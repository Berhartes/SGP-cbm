import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';

export interface AuthRequest extends Request {
  user?: {
    id: number;
    rg: string;
    role: string;
  };
}

export const authenticate = (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): void => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader) {
      res.status(401).json({
        error: {
          code: 'MISSING_TOKEN',
          message: 'Token de autenticação não fornecido',
          timestamp: new Date().toISOString(),
        },
      });
      return;
    }

    const token = authHeader.startsWith('Bearer ')
      ? authHeader.substring(7)
      : authHeader;

    if (!token) {
      res.status(401).json({
        error: {
          code: 'INVALID_TOKEN_FORMAT',
          message: 'Formato de token inválido',
          timestamp: new Date().toISOString(),
        },
      });
      return;
    }

    const secret = process.env.JWT_SECRET || 'test-secret-key';

    try {
      const decoded = jwt.verify(token, secret) as {
        id: number;
        rg: string;
        role: string;
      };

      req.user = decoded;
      next();
    } catch (jwtError) {
      if (jwtError instanceof jwt.TokenExpiredError) {
        res.status(401).json({
          error: {
            code: 'TOKEN_EXPIRED',
            message: 'Token expirado',
            timestamp: new Date().toISOString(),
          },
        });
        return;
      }

      res.status(401).json({
        error: {
          code: 'INVALID_TOKEN',
          message: 'Token inválido',
          timestamp: new Date().toISOString(),
        },
      });
      return;
    }
  } catch (error) {
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Erro interno do servidor',
        timestamp: new Date().toISOString(),
      },
    });
  }
};
