import { describe, test, expect } from 'vitest';
import request from 'supertest';
import * as fc from 'fast-check';
import jwt from 'jsonwebtoken';
import { app } from '../index';

// Feature: sgp-bombeiros-auth-system, Property 49: API requests validate authentication
// Validates: Requirements 18.4

const JWT_SECRET = process.env.JWT_SECRET || 'test-secret-key-for-testing';

describe('Property 49: API requests validate authentication', () => {
  test('protected endpoints reject requests without authentication token', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constant('/api/protected'),
        async (endpoint) => {
          const response = await request(app)
            .get(endpoint)
            .expect((res) => {
              expect(res.status).toBe(401);
            });

          expect(response.body).toHaveProperty('error');
          expect(response.body.error).toHaveProperty('code');
          expect(response.body.error.code).toBe('MISSING_TOKEN');
        }
      ),
      { numRuns: 100 }
    );
  });

  test('protected endpoints reject requests with invalid token format', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.string({ minLength: 1, maxLength: 50 }),
        async (invalidToken) => {
          // Skip valid JWT-like tokens
          fc.pre(!invalidToken.includes('.') || invalidToken.split('.').length !== 3);

          const response = await request(app)
            .get('/api/protected')
            .set('Authorization', `Bearer ${invalidToken}`)
            .expect((res) => {
              expect(res.status).toBe(401);
            });

          expect(response.body).toHaveProperty('error');
          expect(response.body.error).toHaveProperty('code');
          expect(['INVALID_TOKEN', 'TOKEN_EXPIRED']).toContain(
            response.body.error.code
          );
        }
      ),
      { numRuns: 100 }
    );
  });

  test('protected endpoints reject requests with malformed authorization header', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.string({ minLength: 0, maxLength: 20 }),
        async (malformedHeader) => {
          // Skip valid Bearer format
          fc.pre(!malformedHeader.startsWith('Bearer '));

          const response = await request(app)
            .get('/api/protected')
            .set('Authorization', malformedHeader)
            .expect((res) => {
              expect(res.status).toBe(401);
            });

          expect(response.body).toHaveProperty('error');
        }
      ),
      { numRuns: 100 }
    );
  });

  test('protected endpoints reject expired tokens', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.record({
          id: fc.integer({ min: 1, max: 10000 }),
          rg: fc.string({ minLength: 5, maxLength: 7 }),
          role: fc.constantFrom('user', 'admin', 'superadmin'),
        }),
        async (userData) => {
          // Create an expired token (expired 1 hour ago)
          const expiredToken = jwt.sign(userData, JWT_SECRET, {
            expiresIn: '-1h',
          });

          const response = await request(app)
            .get('/api/protected')
            .set('Authorization', `Bearer ${expiredToken}`)
            .expect((res) => {
              expect(res.status).toBe(401);
            });

          expect(response.body).toHaveProperty('error');
          expect(response.body.error.code).toBe('TOKEN_EXPIRED');
        }
      ),
      { numRuns: 100 }
    );
  });

  test('protected endpoints accept valid authentication tokens', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.record({
          id: fc.integer({ min: 1, max: 10000 }),
          rg: fc.string({ minLength: 5, maxLength: 7 }),
          role: fc.constantFrom('user', 'admin', 'superadmin'),
        }),
        async (userData) => {
          // Create a valid token
          const validToken = jwt.sign(userData, JWT_SECRET, {
            expiresIn: '8h',
          });

          const response = await request(app)
            .get('/api/protected')
            .set('Authorization', `Bearer ${validToken}`)
            .expect((res) => {
              expect(res.status).toBe(200);
            });

          expect(response.body).toHaveProperty('message');
          expect(response.body.message).toBe('Access granted');
          expect(response.body).toHaveProperty('user');
          expect(response.body.user.id).toBe(userData.id);
          expect(response.body.user.rg).toBe(userData.rg);
          expect(response.body.user.role).toBe(userData.role);
        }
      ),
      { numRuns: 100 }
    );
  });

  test('protected endpoints reject tokens signed with wrong secret', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.record({
          id: fc.integer({ min: 1, max: 10000 }),
          rg: fc.string({ minLength: 5, maxLength: 7 }),
          role: fc.constantFrom('user', 'admin', 'superadmin'),
        }),
        fc.string({ minLength: 10, maxLength: 50 }),
        async (userData, wrongSecret) => {
          // Skip if wrong secret matches the correct one
          fc.pre(wrongSecret !== JWT_SECRET);

          // Create a token with wrong secret
          const invalidToken = jwt.sign(userData, wrongSecret, {
            expiresIn: '8h',
          });

          const response = await request(app)
            .get('/api/protected')
            .set('Authorization', `Bearer ${invalidToken}`)
            .expect((res) => {
              expect(res.status).toBe(401);
            });

          expect(response.body).toHaveProperty('error');
          expect(response.body.error.code).toBe('INVALID_TOKEN');
        }
      ),
      { numRuns: 100 }
    );
  });

  test('protected endpoints validate token structure', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.oneof(
          fc.constant(''),
          fc.constant('not.a.token'),
          fc.constant('invalid'),
          fc.string({ minLength: 1, maxLength: 20 })
        ),
        async (invalidToken) => {
          const response = await request(app)
            .get('/api/protected')
            .set('Authorization', `Bearer ${invalidToken}`)
            .expect((res) => {
              expect(res.status).toBe(401);
            });

          expect(response.body).toHaveProperty('error');
          expect(['INVALID_TOKEN', 'INVALID_TOKEN_FORMAT']).toContain(
            response.body.error.code
          );
        }
      ),
      { numRuns: 100 }
    );
  });
});
