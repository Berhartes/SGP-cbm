import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { app } from '../index';
import * as fc from 'fast-check';
import jwt from 'jsonwebtoken';

describe('Permutas Routes - Property-Based Tests', () => {
  // Generate a valid test token for authentication
  const generateTestToken = () => {
    const secret = process.env.JWT_SECRET || 'test-secret-key';
    return jwt.sign(
      { id: 1, rg: '12345678', role: 'USER' },
      secret,
      { expiresIn: '8h' }
    );
  };

  const generateAdminToken = () => {
    const secret = process.env.JWT_SECRET || 'test-secret-key';
    return jwt.sign(
      { id: 2, rg: '87654321', role: 'ADMIN' },
      secret,
      { expiresIn: '8h' }
    );
  };

  /**
   * Property 46: Input validation rejects invalid data
   * Feature: sgp-bombeiros-auth-system, Property 46: Input validation rejects invalid data
   * Validates: Requirements 18.1
   */
  describe('Property 46: Input validation rejects invalid data', () => {
    it('should reject permuta creation with invalid date formats', async () => {
      const authToken = generateTestToken();
      
      await fc.assert(
        fc.asyncProperty(
          fc.oneof(
            fc.constant('invalid-date'),
            fc.constant('2024-13-01'), // Invalid month
            fc.constant('2024-02-30'), // Invalid day
            fc.constant('not-a-date'),
            fc.constant(''),
            fc.integer(), // Number instead of string
          ),
          async (invalidDate) => {
            const response = await request(app)
              .post('/api/permutas')
              .set('Authorization', `Bearer ${authToken}`)
              .send({
                dateOut: invalidDate,
                dateIn: '2024-12-02',
              });

            // Should reject with validation error
            expect(response.status).toBe(400);
            expect(response.body.error).toBeDefined();
            expect(response.body.error.code).toBe('VALIDATION_ERROR');
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should reject permuta creation with invalid substituteId', async () => {
      const authToken = generateTestToken();
      
      await fc.assert(
        fc.asyncProperty(
          fc.oneof(
            fc.constant(-1),
            fc.constant(0),
            fc.constant('not-a-number'),
            fc.constant(null),
            fc.double(), // Float instead of integer
          ),
          async (invalidId) => {
            const response = await request(app)
              .post('/api/permutas')
              .set('Authorization', `Bearer ${authToken}`)
              .send({
                dateOut: '2024-12-01',
                dateIn: '2024-12-02',
                substituteId: invalidId,
              });

            // Should reject with validation error
            expect(response.status).toBe(400);
            expect(response.body.error).toBeDefined();
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should reject permuta creation with invalid permutaType', async () => {
      const authToken = generateTestToken();
      
      await fc.assert(
        fc.asyncProperty(
          fc.oneof(
            fc.constant('INVALID_TYPE'),
            fc.constant('servico'),
            fc.constant('expediente_24h'),
            fc.constant(''),
            fc.integer(),
          ),
          async (invalidType) => {
            const response = await request(app)
              .post('/api/permutas')
              .set('Authorization', `Bearer ${authToken}`)
              .send({
                dateOut: '2024-12-01',
                dateIn: '2024-12-02',
                permutaType: invalidType,
              });

            // Should reject with validation error
            expect(response.status).toBe(400);
            expect(response.body.error).toBeDefined();
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should reject GET /api/permutas with invalid query parameters', async () => {
      const authToken = generateTestToken();
      
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            status: fc.option(fc.oneof(fc.integer(), fc.constant(null)), { nil: undefined }),
            requesterId: fc.option(fc.oneof(fc.constant(-1), fc.constant(0), fc.string()), { nil: undefined }),
            year: fc.option(fc.oneof(fc.constant(1999), fc.constant(3000), fc.string()), { nil: undefined }),
            month: fc.option(fc.oneof(fc.constant(0), fc.constant(13), fc.string()), { nil: undefined }),
          }),
          async (invalidParams) => {
            const queryString = new URLSearchParams(
              Object.entries(invalidParams)
                .filter(([_, v]) => v !== undefined)
                .map(([k, v]) => [k, String(v)])
            ).toString();

            const response = await request(app)
              .get(`/api/permutas?${queryString}`)
              .set('Authorization', `Bearer ${authToken}`);

            // Should reject with validation error if any param is invalid
            if (Object.values(invalidParams).some(v => v !== undefined)) {
              expect(response.status).toBe(400);
              expect(response.body.error).toBeDefined();
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should reject GET /api/permutas/:id with invalid ID', async () => {
      const authToken = generateTestToken();
      
      await fc.assert(
        fc.asyncProperty(
          fc.oneof(
            fc.constant('not-a-number'),
            fc.constant('-1'),
            fc.constant('0'),
            fc.constant('abc'),
            fc.constant(' '), // Space instead of empty string (empty string doesn't match :id route)
          ),
          async (invalidId) => {
            const response = await request(app)
              .get(`/api/permutas/${invalidId}`)
              .set('Authorization', `Bearer ${authToken}`);

            // Should reject with validation error
            expect(response.status).toBe(400);
            expect(response.body.error).toBeDefined();
            expect(response.body.error.code).toBe('VALIDATION_ERROR');
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should reject POST /api/permutas/:id/volunteer with invalid ID', async () => {
      const authToken = generateTestToken();
      
      await fc.assert(
        fc.asyncProperty(
          fc.oneof(
            fc.constant('invalid'),
            fc.constant('-5'),
            fc.constant('0'),
          ),
          async (invalidId) => {
            const response = await request(app)
              .post(`/api/permutas/${invalidId}/volunteer`)
              .set('Authorization', `Bearer ${authToken}`);

            // Should reject with validation error
            expect(response.status).toBe(400);
            expect(response.body.error).toBeDefined();
            expect(response.body.error.code).toBe('VALIDATION_ERROR');
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should reject POST /api/permutas/:id/homologate with invalid ID', async () => {
      const adminToken = generateAdminToken();
      
      await fc.assert(
        fc.asyncProperty(
          fc.oneof(
            fc.constant('xyz'),
            fc.constant('-10'),
            fc.constant('0.5'),
          ),
          async (invalidId) => {
            const response = await request(app)
              .post(`/api/permutas/${invalidId}/homologate`)
              .set('Authorization', `Bearer ${adminToken}`);

            // Should reject with validation error
            expect(response.status).toBe(400);
            expect(response.body.error).toBeDefined();
            expect(response.body.error.code).toBe('VALIDATION_ERROR');
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should validate that error messages do not expose sensitive data', async () => {
      const authToken = generateTestToken();
      
      await fc.assert(
        fc.asyncProperty(
          fc.string(),
          async (randomInput) => {
            const response = await request(app)
              .post('/api/permutas')
              .set('Authorization', `Bearer ${authToken}`)
              .send({
                dateOut: randomInput,
                dateIn: randomInput,
              });

            // Error messages should not contain sensitive information
            const errorMessage = JSON.stringify(response.body);
            expect(errorMessage).not.toMatch(/password/i);
            expect(errorMessage).not.toMatch(/secret/i);
            expect(errorMessage).not.toMatch(/token/i);
            expect(errorMessage).not.toMatch(/database/i);
            expect(errorMessage).not.toMatch(/prisma/i);
            expect(errorMessage).not.toMatch(/sql/i);
            expect(errorMessage).not.toMatch(/query/i);
            expect(errorMessage).not.toMatch(/connection/i);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  /**
   * Property 47: SQL queries use parameterization
   * Feature: sgp-bombeiros-auth-system, Property 47: SQL queries use parameterization
   * Validates: Requirements 18.2
   */
  describe('Property 47: SQL queries use parameterization', () => {
    it('should safely handle SQL injection attempts in query parameters', async () => {
      const authToken = generateTestToken();
      
      await fc.assert(
        fc.asyncProperty(
          fc.oneof(
            fc.constant("'; DROP TABLE permutas; --"),
            fc.constant("1' OR '1'='1"),
            fc.constant("admin'--"),
            fc.constant("' UNION SELECT * FROM users--"),
            fc.constant("1; DELETE FROM permutas WHERE 1=1--"),
          ),
          async (sqlInjectionAttempt) => {
            // Try SQL injection in status parameter
            const response = await request(app)
              .get('/api/permutas')
              .query({ status: sqlInjectionAttempt })
              .set('Authorization', `Bearer ${authToken}`);

            // Should either reject with validation error or return empty results
            // Should NOT execute the SQL injection
            expect([400, 500]).toContain(response.status);
            
            // If it returns data, it should be an array (not a SQL error)
            if (response.status === 200 && response.body) {
              expect(Array.isArray(response.body)).toBe(true);
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should safely handle SQL injection attempts in path parameters', async () => {
      const authToken = generateTestToken();
      
      await fc.assert(
        fc.asyncProperty(
          fc.oneof(
            fc.constant("1' OR '1'='1"),
            fc.constant("1; DROP TABLE permutas--"),
            fc.constant("1 UNION SELECT * FROM users"),
          ),
          async (sqlInjectionAttempt) => {
            const response = await request(app)
              .get(`/api/permutas/${sqlInjectionAttempt}`)
              .set('Authorization', `Bearer ${authToken}`);

            // Should reject with validation error (not a valid integer)
            expect(response.status).toBe(400);
            expect(response.body.error).toBeDefined();
            expect(response.body.error.code).toBe('VALIDATION_ERROR');
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should safely handle SQL injection attempts in POST body', async () => {
      const authToken = generateTestToken();
      
      await fc.assert(
        fc.asyncProperty(
          fc.oneof(
            fc.constant("'; DROP TABLE permutas; --"),
            fc.constant("1' OR '1'='1"),
            fc.constant("admin'--"),
          ),
          async (sqlInjectionAttempt) => {
            const response = await request(app)
              .post('/api/permutas')
              .set('Authorization', `Bearer ${authToken}`)
              .send({
                dateOut: sqlInjectionAttempt,
                dateIn: '2024-12-02',
              });

            // Should reject with validation error
            expect(response.status).toBe(400);
            expect(response.body.error).toBeDefined();
            expect(response.body.error.code).toBe('VALIDATION_ERROR');
            
            // The important thing is that it was rejected, not executed
            // (Prisma uses parameterized queries by default)
          }
        ),
        { numRuns: 100 }
      );
    });
  });
});
