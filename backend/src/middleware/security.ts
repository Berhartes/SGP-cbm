import { Request, Response, NextFunction } from 'express';
import helmet from 'helmet';
import cors from 'cors';
import rateLimit from 'express-rate-limit';

/**
 * Security Middleware Configuration
 * Implements comprehensive security measures including:
 * - Helmet.js for security headers
 * - CORS with whitelist
 * - Rate limiting (global and per-route)
 * - Request logging
 * - Content-Type validation
 * - CSRF protection
 */

// CORS Configuration with whitelist
const allowedOrigins = process.env.ALLOWED_ORIGINS
  ? process.env.ALLOWED_ORIGINS.split(',')
  : ['http://localhost:3000', 'http://localhost:5173'];

export const corsMiddleware = cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (like mobile apps or curl requests)
    if (!origin) return callback(null, true);
    
    if (allowedOrigins.indexOf(origin) !== -1) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
});

// Helmet configuration for security headers
export const helmetMiddleware = helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", 'data:', 'https:'],
    },
  },
  hsts: {
    maxAge: 31536000, // 1 year
    includeSubDomains: true,
    preload: true,
  },
  frameguard: {
    action: 'deny',
  },
  noSniff: true,
  xssFilter: true,
});

// Global rate limiter - 100 requests per 15 minutes per IP
export const globalRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100,
  message: {
    error: {
      code: 'RATE_LIMIT_EXCEEDED',
      message: 'Muitas requisições. Por favor, tente novamente mais tarde.',
      timestamp: new Date().toISOString(),
    },
  },
  standardHeaders: true,
  legacyHeaders: false,
  // Skip rate limiting for health check endpoints
  skip: (req) => req.path === '/health' || req.path === '/health/db',
});

// Strict rate limiter for authentication endpoints - 5 requests per 15 minutes per IP
export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5,
  message: {
    error: {
      code: 'AUTH_RATE_LIMIT_EXCEEDED',
      message: 'Muitas tentativas de autenticação. Por favor, aguarde 15 minutos.',
      timestamp: new Date().toISOString(),
    },
  },
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true, // Don't count successful requests
});

// Moderate rate limiter for sensitive operations - 20 requests per 15 minutes per IP
export const sensitiveOperationRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 20,
  message: {
    error: {
      code: 'OPERATION_RATE_LIMIT_EXCEEDED',
      message: 'Muitas operações sensíveis. Por favor, aguarde alguns minutos.',
      timestamp: new Date().toISOString(),
    },
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// Request logging middleware
export const requestLogger = (req: Request, res: Response, next: NextFunction) => {
  const start = Date.now();
  
  // Log request
  const requestInfo = {
    method: req.method,
    path: req.path,
    ip: req.ip,
    userAgent: req.get('user-agent'),
    timestamp: new Date().toISOString(),
  };
  
  // Don't log sensitive data
  if (process.env.NODE_ENV !== 'production') {
    console.log(`[${requestInfo.timestamp}] ${requestInfo.method} ${requestInfo.path}`);
  }
  
  // Log response
  res.on('finish', () => {
    const duration = Date.now() - start;
    const logLevel = res.statusCode >= 400 ? 'ERROR' : 'INFO';
    
    if (process.env.NODE_ENV !== 'production' || res.statusCode >= 400) {
      console.log(
        `[${logLevel}] ${requestInfo.method} ${requestInfo.path} - ${res.statusCode} - ${duration}ms`
      );
    }
  });
  
  next();
};

// Content-Type validation middleware
export const validateContentType = (allowedTypes: string[]) => {
  return (req: Request, res: Response, next: NextFunction) => {
    // Skip validation for GET, DELETE, and OPTIONS requests
    if (['GET', 'DELETE', 'OPTIONS'].includes(req.method)) {
      return next();
    }
    
    const contentType = req.get('content-type');
    
    if (!contentType) {
      return res.status(400).json({
        error: {
          code: 'MISSING_CONTENT_TYPE',
          message: 'Content-Type header é obrigatório',
          timestamp: new Date().toISOString(),
        },
      });
    }
    
    // Check if content type matches any allowed type
    const isAllowed = allowedTypes.some(type => 
      contentType.toLowerCase().includes(type.toLowerCase())
    );
    
    if (!isAllowed) {
      return res.status(415).json({
        error: {
          code: 'UNSUPPORTED_CONTENT_TYPE',
          message: `Content-Type não suportado. Tipos aceitos: ${allowedTypes.join(', ')}`,
          timestamp: new Date().toISOString(),
        },
      });
    }
    
    next();
  };
};

// CSRF token validation middleware (for state-changing operations)
// Note: This is a simple implementation. For production, consider using csurf package
export const csrfProtection = (req: Request, res: Response, next: NextFunction) => {
  // Skip CSRF for GET, HEAD, OPTIONS
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    return next();
  }
  
  // Skip CSRF for API endpoints using JWT (stateless)
  // JWT itself provides protection against CSRF
  const authHeader = req.get('authorization');
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return next();
  }
  
  // For session-based auth, validate CSRF token
  const csrfToken = req.get('x-csrf-token') || req.body._csrf;
  const sessionToken = req.get('x-session-csrf');
  
  if (!csrfToken || !sessionToken || csrfToken !== sessionToken) {
    return res.status(403).json({
      error: {
        code: 'CSRF_TOKEN_INVALID',
        message: 'Token CSRF inválido ou ausente',
        timestamp: new Date().toISOString(),
      },
    });
  }
  
  next();
};

// Sanitize error messages to prevent information disclosure
export const sanitizeError = (error: any): { code: string; message: string } => {
  // Default safe error message
  const safeError = {
    code: 'INTERNAL_ERROR',
    message: 'Ocorreu um erro interno. Por favor, tente novamente.',
  };
  
  // Handle null, undefined, or non-object errors
  if (!error || typeof error !== 'object') {
    return safeError;
  }
  
  // Known safe error types that can be exposed
  const safeErrorCodes = [
    'INVALID_CREDENTIALS',
    'ACCOUNT_LOCKED',
    'SESSION_EXPIRED',
    'INSUFFICIENT_PERMISSIONS',
    'VALIDATION_ERROR',
    'RESOURCE_NOT_FOUND',
    'RESOURCE_CONFLICT',
    'RATE_LIMIT_EXCEEDED',
    'AUTH_RATE_LIMIT_EXCEEDED',
    'OPERATION_RATE_LIMIT_EXCEEDED',
    'MISSING_CONTENT_TYPE',
    'UNSUPPORTED_CONTENT_TYPE',
    'CSRF_TOKEN_INVALID',
  ];
  
  if (error.code && safeErrorCodes.includes(error.code)) {
    return {
      code: error.code,
      message: error.message || safeError.message,
    };
  }
  
  // For validation errors, sanitize the message
  if (error.name === 'ValidationError' || error.code === 'VALIDATION_ERROR') {
    return {
      code: 'VALIDATION_ERROR',
      message: 'Dados inválidos fornecidos',
    };
  }
  
  // Log the actual error for debugging (but don't expose to client)
  if (process.env.NODE_ENV !== 'production') {
    console.error('Error details:', error);
  }
  
  return safeError;
};

// Global error handler middleware
export const errorHandler = (
  error: any,
  req: Request,
  res: Response,
  next: NextFunction
) => {
  // If headers already sent, delegate to default Express error handler
  if (res.headersSent) {
    return next(error);
  }
  
  // Sanitize error message
  const sanitized = sanitizeError(error);
  
  // Determine status code
  let statusCode = 500;
  if (error.statusCode) {
    statusCode = error.statusCode;
  } else if (error.code === 'VALIDATION_ERROR') {
    statusCode = 400;
  } else if (error.code === 'INVALID_CREDENTIALS') {
    statusCode = 401;
  } else if (error.code === 'SESSION_EXPIRED') {
    statusCode = 401;
  } else if (error.code === 'INSUFFICIENT_PERMISSIONS' || error.code === 'ACCOUNT_LOCKED') {
    statusCode = 403;
  } else if (error.code === 'RESOURCE_NOT_FOUND') {
    statusCode = 404;
  } else if (error.code === 'RESOURCE_CONFLICT') {
    statusCode = 409;
  } else if (error.code?.includes('RATE_LIMIT')) {
    statusCode = 429;
  }
  
  // Send error response
  res.status(statusCode).json({
    error: {
      code: sanitized.code,
      message: sanitized.message,
      timestamp: new Date().toISOString(),
      requestId: req.get('x-request-id') || 'unknown',
    },
  });
};

// Request ID middleware (for tracking requests)
export const requestId = (req: Request, res: Response, next: NextFunction) => {
  const id = req.get('x-request-id') || `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  req.headers['x-request-id'] = id;
  res.setHeader('x-request-id', id);
  next();
};
