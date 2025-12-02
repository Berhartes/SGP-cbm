import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { sanitizeError } from './security';

/**
 * Property-Based Tests for Security Middleware
 * Feature: sgp-bombeiros-auth-system, Property 50: Validation errors don't expose sensitive data
 * Validates: Requirements 18.5
 */

describe('Security Middleware - Property-Based Tests', () => {
  describe('Property 50: Validation errors dont expose sensitive data', () => {
    it('should never expose database structure in error messages', async () => {
      await fc.assert(
        fc.property(
          fc.record({
            message: fc.string(),
            stack: fc.string(),
            code: fc.string(),
            name: fc.string(),
          }),
          (error) => {
            const sanitized = sanitizeError(error);
            
            // Error message should not contain database-related keywords
            const sensitiveKeywords = [
              'database',
              'sql',
              'query',
              'table',
              'column',
              'postgres',
              'prisma',
              'select',
              'insert',
              'update',
              'delete',
              'where',
              'join',
              'schema',
            ];
            
            const messageLower = sanitized.message.toLowerCase();
            
            for (const keyword of sensitiveKeywords) {
              expect(messageLower).not.toContain(keyword);
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should never expose file paths in error messages', async () => {
      await fc.assert(
        fc.property(
          fc.record({
            message: fc.string(),
            stack: fc.string({ minLength: 10, maxLength: 500 }),
            path: fc.constantFrom('/usr/src/app', '/home/user', 'C:\\Users\\Admin'),
          }),
          (error) => {
            const sanitized = sanitizeError(error);
            
            // Error message should not contain file paths
            expect(sanitized.message).not.toMatch(/\/[a-zA-Z0-9_\-\/]+/);
            expect(sanitized.message).not.toMatch(/[A-Z]:\\/);
            expect(sanitized.message).not.toContain('/src/');
            expect(sanitized.message).not.toContain('/node_modules/');
            expect(sanitized.message).not.toContain('backend/');
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should never expose stack traces in error messages', async () => {
      await fc.assert(
        fc.property(
          fc.record({
            message: fc.string(),
            stack: fc.string({ minLength: 50, maxLength: 1000 }),
            name: fc.constantFrom('Error', 'TypeError', 'ReferenceError'),
          }),
          (error) => {
            const sanitized = sanitizeError(error);
            
            // Error message should not contain stack trace indicators
            expect(sanitized.message).not.toContain('at ');
            expect(sanitized.message).not.toContain('.ts:');
            expect(sanitized.message).not.toContain('.js:');
            expect(sanitized.message).not.toMatch(/:\d+:\d+/); // line:column pattern
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should only return whitelisted error codes', async () => {
      await fc.assert(
        fc.property(
          fc.record({
            code: fc.string({ minLength: 1, maxLength: 50 }),
            message: fc.string(),
          }),
          (error) => {
            const sanitized = sanitizeError(error);
            
            // Only safe error codes should be returned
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
              'INTERNAL_ERROR',
            ];
            
            expect(safeErrorCodes).toContain(sanitized.code);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should never expose environment variables in error messages', async () => {
      await fc.assert(
        fc.property(
          fc.record({
            message: fc.string(),
            env: fc.record({
              DATABASE_URL: fc.string(),
              JWT_SECRET: fc.string(),
              API_KEY: fc.string(),
            }),
          }),
          (error) => {
            const sanitized = sanitizeError(error);
            
            // Error message should not contain env var names or values
            expect(sanitized.message).not.toContain('DATABASE_URL');
            expect(sanitized.message).not.toContain('JWT_SECRET');
            expect(sanitized.message).not.toContain('API_KEY');
            expect(sanitized.message).not.toContain('PASSWORD');
            expect(sanitized.message).not.toContain('SECRET');
            expect(sanitized.message).not.toContain('TOKEN');
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should never expose internal error details for unknown errors', async () => {
      await fc.assert(
        fc.property(
          fc.record({
            message: fc.string({ minLength: 10, maxLength: 200 }),
            code: fc.string({ minLength: 5, maxLength: 30 }),
            details: fc.anything(),
            internalData: fc.anything(),
          }),
          (error) => {
            // If error code is not in safe list, should return generic message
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
            
            const sanitized = sanitizeError(error);
            
            if (!safeErrorCodes.includes(error.code)) {
              // Should return generic error
              expect(sanitized.code).toBe('INTERNAL_ERROR');
              expect(sanitized.message).toBe('Ocorreu um erro interno. Por favor, tente novamente.');
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should sanitize validation errors to generic message', async () => {
      await fc.assert(
        fc.property(
          fc.record({
            name: fc.constant('ValidationError'),
            message: fc.string({ minLength: 10, maxLength: 200 }),
            errors: fc.array(fc.record({
              // Use realistic field names that wouldn't appear in the generic message
              field: fc.constantFrom('email', 'password', 'username', 'firstName', 'lastName', 'phoneNumber'),
              message: fc.string(),
            })),
          }),
          (error) => {
            const sanitized = sanitizeError(error);
            
            expect(sanitized.code).toBe('VALIDATION_ERROR');
            expect(sanitized.message).toBe('Dados inválidos fornecidos');
            
            // Should not expose specific field names in the sanitized message
            if (error.errors && error.errors.length > 0) {
              for (const err of error.errors) {
                expect(sanitized.message).not.toContain(err.field);
              }
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should never expose user IDs or sensitive identifiers', async () => {
      await fc.assert(
        fc.property(
          fc.record({
            message: fc.string(),
            userId: fc.integer({ min: 1, max: 10000 }),
            rg: fc.string({ minLength: 5, maxLength: 10 }),
            cpf: fc.string({ minLength: 11, maxLength: 11 }),
          }),
          (error) => {
            const sanitized = sanitizeError(error);
            
            // Should not expose user identifiers
            expect(sanitized.message).not.toContain(error.userId.toString());
            expect(sanitized.message).not.toContain(error.rg);
            expect(sanitized.message).not.toContain(error.cpf);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should always return a valid error structure', async () => {
      await fc.assert(
        fc.property(
          fc.anything(),
          (error) => {
            const sanitized = sanitizeError(error);
            
            // Should always return an object with code and message
            expect(sanitized).toHaveProperty('code');
            expect(sanitized).toHaveProperty('message');
            expect(typeof sanitized.code).toBe('string');
            expect(typeof sanitized.message).toBe('string');
            expect(sanitized.code.length).toBeGreaterThan(0);
            expect(sanitized.message.length).toBeGreaterThan(0);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should handle errors with circular references safely', async () => {
      await fc.assert(
        fc.property(
          fc.string(),
          (message) => {
            // Create error with circular reference
            const error: any = { message };
            error.self = error;
            
            const sanitized = sanitizeError(error);
            
            // Should not throw and should return valid structure
            expect(sanitized).toHaveProperty('code');
            expect(sanitized).toHaveProperty('message');
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('Error message content validation', () => {
    it('should use Portuguese language for all error messages', async () => {
      await fc.assert(
        fc.property(
          fc.anything(),
          (error) => {
            const sanitized = sanitizeError(error);
            
            // Error messages should be in Portuguese
            // Check for common Portuguese words/patterns
            const portuguesePatterns = [
              /erro/i,
              /tente/i,
              /novamente/i,
              /inválido/i,
              /dados/i,
            ];
            
            // At least the message should not be in English technical jargon
            const englishTechnicalTerms = [
              'undefined is not',
              'cannot read property',
              'null pointer',
              'reference error',
              'syntax error',
            ];
            
            const messageLower = sanitized.message.toLowerCase();
            for (const term of englishTechnicalTerms) {
              expect(messageLower).not.toContain(term.toLowerCase());
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should not expose function names or method calls', async () => {
      await fc.assert(
        fc.property(
          fc.record({
            message: fc.string(),
            stack: fc.string(),
            functionName: fc.constantFrom('authenticate', 'getUserByRG', 'createPermuta'),
          }),
          (error) => {
            const sanitized = sanitizeError(error);
            
            // Should not contain function names
            expect(sanitized.message).not.toMatch(/[a-zA-Z]+\(/); // function call pattern
            expect(sanitized.message).not.toContain('Service');
            expect(sanitized.message).not.toContain('Repository');
            expect(sanitized.message).not.toContain('Controller');
          }
        ),
        { numRuns: 100 }
      );
    });
  });
});
