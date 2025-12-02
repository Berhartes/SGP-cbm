import express from 'express';
import dotenv from 'dotenv';
import prisma from './lib/prisma';
import { authenticate, AuthRequest } from './middleware/auth';
import authRoutes from './routes/auth';
import userRoutes from './routes/users';
import permutaRoutes from './routes/permutas';
import calendarRoutes from './routes/calendar';
import auditRoutes from './routes/audit';
import notificationRoutes from './routes/notifications';
import {
  helmetMiddleware,
  corsMiddleware,
  globalRateLimiter,
  requestLogger,
  requestId,
  validateContentType,
  errorHandler,
} from './middleware/security';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// Security middleware - applied first
app.use(requestId);
app.use(helmetMiddleware);
app.use(corsMiddleware);
app.use(requestLogger);
app.use(globalRateLimiter);

// Body parsing middleware
app.use(express.json());
app.use(validateContentType(['application/json', 'multipart/form-data']));

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', message: 'SGP Bombeiros API is running' });
});

app.get('/health/db', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: 'ok', message: 'Database connection is healthy' });
  } catch (error) {
    res.status(503).json({ 
      status: 'error', 
      message: 'Database connection failed',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Protected route example
app.get('/api/protected', authenticate, (req: AuthRequest, res) => {
  res.json({
    message: 'Access granted',
    user: req.user,
  });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/permutas', permutaRoutes);
app.use('/api/calendar', calendarRoutes);
app.use('/api/audit', auditRoutes);
app.use('/api/notifications', notificationRoutes);

// Global error handler - must be last
app.use(errorHandler);

// Export app for testing
export { app };

// Only start server if not in test environment
if (process.env.NODE_ENV !== 'test') {
  app.listen(PORT, async () => {
    console.log(`🚀 Server running on port ${PORT}`);
    
    // Test database connection on startup
    try {
      await prisma.$connect();
      console.log('✅ Database connected successfully');
    } catch (error) {
      console.error('❌ Database connection failed:', error);
      console.log('⚠️  Server will continue running, but database operations will fail');
      console.log('📖 See backend/DATABASE_SETUP.md for setup instructions');
    }
  });
}
