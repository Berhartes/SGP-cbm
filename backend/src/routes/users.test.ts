import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import * as fc from 'fast-check';
import request from 'supertest';
import { app } from '../index';
import prisma from '../lib/prisma';
import jwt from 'jsonwebtoken';

// Feature: sgp-bombeiros-auth-system, Property 49: API requests validate authentication
// Validates: Requirements 18.4

describe('User API Routes - Property-Based Tests', () => {
  const JWT_SECRET = process.env.JWT_SECRET || 'test-secret-key';

  beforeAll(async () => {
    // Try to connect to database, but don't fail if unavailable
    try {
      await prisma.$connect();
    } catch (error) {
      console.warn('Database not available for tests, some tests may fail');
    }
  });

  afterAll(async () => {
    // Clean up and disconnect
    try {
      await prisma.$disconnect();
    } catch (error) {
      // Ignore disconnect errors
    }
  });

  beforeEach(async () => {
    // Clean up test data before each test
    try {
      await prisma.user.deleteMany({
        where: {
          rg: {
            startsWith: 'TEST',
          },
        },
      });
    } catch (error) {
      // Ignore cleanup errors if DB not available
    }
  });

  /**
   * Property 49: API requests validate authentication
   * For any API request to protected endpoints, invalid or missing authentication 
   * tokens should result in rejection.
   */
  describe('Property 49: API requests validate authentication', () => {
    it('protected endpoints reject requests without valid authentication', async () => {
      await fc.assert(
        fc.asyncProperty(fc.string(), fc.string(), async (invalidToken1: string, invalidToken2: string) => {
          // Test 1: No token at all
          const noTokenResponse = await request(app)
            .get('/api/users')
            .expect(401);

          expect(noTokenResponse.body.error).toBeDefined();
          expect(noTokenResponse.body.error.code).toBe('MISSING_TOKEN');

          // Test 2: Invalid token format (only test if token is non-empty)
          if (invalidToken1.length > 0) {
            const invalidFormatResponse = await request(app)
              .get('/api/users')
              .set('Authorization', invalidToken1)
              .expect(401);

            expect(invalidFormatResponse.body.error).toBeDefined();
            expect(['INVALID_TOKEN_FORMAT', 'INVALID_TOKEN', 'MISSING_TOKEN']).toContain(
              invalidFormatResponse.body.error.code
            );
          }

          // Test 3: Malformed Bearer token
          const malformedResponse = await request(app)
            .get('/api/users')
            .set('Authorization', `Bearer ${invalidToken2}`)
            .expect(401);

          expect(malformedResponse.body.error).toBeDefined();
          expect(malformedResponse.body.error.code).toBe('INVALID_TOKEN');
        }),
        { numRuns: 100 }
      );
    });

    it('valid tokens grant access to appropriate endpoints', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            id: fc.integer({ min: 1, max: 10000 }),
            rg: fc.string({ minLength: 5, maxLength: 10 }),
            role: fc.constantFrom('USER', 'ADMIN', 'SUPERADMIN'),
          }),
          async (userData: { id: number; rg: string; role: string }) => {
            // Create a valid token
            const token = jwt.sign(userData, JWT_SECRET, { expiresIn: '8h' });

            // Test that valid token allows access (even if user doesn't exist in DB)
            // The authentication middleware should validate the token structure
            const response = await request(app)
              .get('/api/protected')
              .set('Authorization', `Bearer ${token}`);

            // Should not be 401 (authentication error)
            expect(response.status).not.toBe(401);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('expired tokens are rejected', async () => {
      const expiredToken = jwt.sign(
        { id: 1, rg: '12345', role: 'USER' },
        JWT_SECRET,
        { expiresIn: '-1h' } // Already expired
      );

      const response = await request(app)
        .get('/api/users')
        .set('Authorization', `Bearer ${expiredToken}`)
        .expect(401);

      expect(response.body.error.code).toBe('TOKEN_EXPIRED');
    });
  });

  /**
   * Additional property: Role-based authorization
   * For any endpoint requiring specific roles, users without those roles should be denied
   */
  describe('Role-based authorization', () => {
    it('non-admin users cannot access admin-only endpoints', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            id: fc.integer({ min: 1, max: 10000 }),
            rg: fc.string({ minLength: 5, maxLength: 10 }),
            role: fc.constantFrom('USER'), // Only regular users
          }),
          async (userData: { id: number; rg: string; role: string }) => {
            const token = jwt.sign(userData, JWT_SECRET, { expiresIn: '8h' });

            // Try to access admin-only endpoint (GET /api/users)
            const response = await request(app)
              .get('/api/users')
              .set('Authorization', `Bearer ${token}`)
              .expect(403);

            expect(response.body.error).toBeDefined();
            expect(response.body.error.code).toBe('FORBIDDEN');
          }
        ),
        { numRuns: 100 }
      );
    });

    it('admin users can access admin-only endpoints', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            id: fc.integer({ min: 1, max: 10000 }),
            rg: fc.string({ minLength: 5, maxLength: 10 }),
            role: fc.constantFrom('ADMIN', 'SUPERADMIN'),
          }),
          async (userData: { id: number; rg: string; role: string }) => {
            const token = jwt.sign(userData, JWT_SECRET, { expiresIn: '8h' });

            // Try to access admin-only endpoint (GET /api/users)
            const response = await request(app)
              .get('/api/users')
              .set('Authorization', `Bearer ${token}`);

            // Should not be 403 (forbidden)
            expect(response.status).not.toBe(403);
            // May be 200 or 500 depending on DB state, but not 403
          }
        ),
        { numRuns: 100 }
      );
    });

    it('non-superadmin users cannot change user roles', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            id: fc.integer({ min: 1, max: 10000 }),
            rg: fc.string({ minLength: 5, maxLength: 10 }),
            role: fc.constantFrom('USER', 'ADMIN'), // Not superadmin
          }),
          fc.integer({ min: 1, max: 10000 }),
          fc.constantFrom('USER', 'ADMIN', 'SUPERADMIN'),
          async (userData: { id: number; rg: string; role: string }, targetUserId: number, newRole: string) => {
            const token = jwt.sign(userData, JWT_SECRET, { expiresIn: '8h' });

            // Try to change user role (superadmin-only endpoint)
            const response = await request(app)
              .put(`/api/users/${targetUserId}/role`)
              .set('Authorization', `Bearer ${token}`)
              .send({ role: newRole })
              .expect(403);

            expect(response.body.error).toBeDefined();
            expect(response.body.error.code).toBe('FORBIDDEN');
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  /**
   * Integration test: Authentication checks for user creation
   * Note: These tests verify authentication/authorization without database
   */
  describe('User creation with authentication', () => {
    it('should reject user creation when not authenticated', async () => {
      const newUser = {
        rg: 'TEST12345',
        cpf: '12345678901',
        password: 'test1234',
        name: 'Test User',
        matricula: 'TEST001',
        ala: 'ALA_1',
      };

      await request(app)
        .post('/api/users')
        .send(newUser)
        .expect(401);
    });

    it('should reject user creation when authenticated as regular user', async () => {
      const userToken = jwt.sign(
        { id: 2, rg: '11111', role: 'USER' },
        JWT_SECRET,
        { expiresIn: '8h' }
      );

      const newUser = {
        rg: 'TEST12345',
        cpf: '12345678901',
        password: 'test1234',
        name: 'Test User',
        matricula: 'TEST001',
        ala: 'ALA_1',
      };

      await request(app)
        .post('/api/users')
        .set('Authorization', `Bearer ${userToken}`)
        .send(newUser)
        .expect(403);
    });
  });
});
