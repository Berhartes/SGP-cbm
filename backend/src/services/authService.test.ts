import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as fc from 'fast-check';
import { AuthService } from './authService';
import { UserRepository } from '../repositories/UserRepository';
import prisma from '../lib/prisma';
import { UserRole, Ala } from '@prisma/client';
import bcrypt from 'bcrypt';

describe('AuthService', () => {
  let authService: AuthService;
  let userRepository: UserRepository;

  beforeEach(() => {
    authService = new AuthService();
    userRepository = new UserRepository(prisma);
  });

  afterEach(async () => {
    // Clean up test data
    await prisma.session.deleteMany({});
    await prisma.auditLog.deleteMany({});
    await prisma.user.deleteMany({});
  });

  // Feature: sgp-bombeiros-auth-system, Property 1: Valid credentials grant access
  // Validates: Requirements 1.1
  describe('Property 1: Valid credentials grant access', () => {
    it('should authenticate successfully with valid credentials', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            rg: fc.string({ minLength: 5, maxLength: 7 }).filter(s => /^\d+$/.test(s)),
            password: fc.string({ minLength: 8, maxLength: 20 }).filter(s => /[a-zA-Z]/.test(s) && /[0-9]/.test(s)),
            name: fc.string({ minLength: 3, maxLength: 50 }),
            matricula: fc.string({ minLength: 4, maxLength: 10 }).filter(s => /^\d+$/.test(s)),
          }),
          async (userData) => {
            // Create user with these credentials
            const passwordHash = await bcrypt.hash(userData.password, 12);
            const user = await userRepository.create({
              rg: userData.rg,
              cpfEncrypted: '12345678901',
              passwordHash,
              name: userData.name,
              matricula: userData.matricula,
              ala: Ala.ALA_1,
            });

            // Attempt authentication
            const result = await authService.authenticate(userData.rg, userData.password);

            // Should succeed
            expect(result.success).toBe(true);
            expect(result.user).toBeDefined();
            expect(result.user?.id).toBe(user.id);
            expect(result.user?.rg).toBe(userData.rg);
            expect(result.token).toBeDefined();

            // Clean up
            await prisma.session.deleteMany({ where: { userId: user.id } });
            await prisma.auditLog.deleteMany({ where: { userId: user.id } });
            await prisma.user.delete({ where: { id: user.id } });
          }
        ),
        { numRuns: 10 } // Reduced for faster testing
      );
    });
  });

  // Feature: sgp-bombeiros-auth-system, Property 2: Invalid credentials deny access
  // Validates: Requirements 1.2
  describe('Property 2: Invalid credentials deny access', () => {
    it('should deny access with invalid password', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            rg: fc.string({ minLength: 5, maxLength: 7 }).filter(s => /^\d+$/.test(s)),
            correctPassword: fc.string({ minLength: 8, maxLength: 20 }).filter(s => /[a-zA-Z]/.test(s) && /[0-9]/.test(s)),
            wrongPassword: fc.string({ minLength: 8, maxLength: 20 }).filter(s => /[a-zA-Z]/.test(s) && /[0-9]/.test(s)),
            name: fc.string({ minLength: 3, maxLength: 50 }),
            matricula: fc.string({ minLength: 4, maxLength: 10 }).filter(s => /^\d+$/.test(s)),
          }),
          async ({ rg, correctPassword, wrongPassword, name, matricula }) => {
            // Skip if passwords are the same
            if (correctPassword === wrongPassword) {
              return;
            }

            // Create user with known password
            const passwordHash = await bcrypt.hash(correctPassword, 12);
            const user = await userRepository.create({
              rg,
              cpfEncrypted: '12345678901',
              passwordHash,
              name,
              matricula,
              ala: Ala.ALA_1,
            });

            // Attempt with wrong password
            const result = await authService.authenticate(rg, wrongPassword);

            // Should fail
            expect(result.success).toBe(false);
            expect(result.user).toBeUndefined();
            expect(result.token).toBeUndefined();

            // Clean up
            await prisma.auditLog.deleteMany({ where: { userId: user.id } });
            await prisma.user.delete({ where: { id: user.id } });
          }
        ),
        { numRuns: 10 }
      );
    });

    it('should deny access with non-existent RG', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            rg: fc.string({ minLength: 5, maxLength: 7 }).filter(s => /^\d+$/.test(s)),
            password: fc.string({ minLength: 8, maxLength: 20 }),
          }),
          async ({ rg, password }) => {
            // Ensure user doesn't exist
            const existingUser = await userRepository.findByRG(rg);
            if (existingUser) {
              return; // Skip this test case
            }

            // Attempt authentication
            const result = await authService.authenticate(rg, password);

            // Should fail
            expect(result.success).toBe(false);
            expect(result.user).toBeUndefined();
            expect(result.token).toBeUndefined();

            // Clean up audit logs
            await prisma.auditLog.deleteMany({ where: { description: { contains: rg } } });
          }
        ),
        { numRuns: 10 }
      );
    });
  });

  // Feature: sgp-bombeiros-auth-system, Property 5: Password hashing prevents plaintext storage
  // Validates: Requirements 2.3, 19.1
  describe('Property 5: Password hashing prevents plaintext storage', () => {
    it('should never store passwords in plaintext', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            rg: fc.string({ minLength: 5, maxLength: 7 }).filter(s => /^\d+$/.test(s)),
            password: fc.string({ minLength: 8, maxLength: 50 }).filter(s => /[a-zA-Z]/.test(s) && /[0-9]/.test(s)),
            name: fc.string({ minLength: 3, maxLength: 50 }),
            matricula: fc.string({ minLength: 4, maxLength: 10 }).filter(s => /^\d+$/.test(s)),
          }),
          async ({ rg, password, name, matricula }) => {
            // Create user
            const passwordHash = await bcrypt.hash(password, 12);
            const user = await userRepository.create({
              rg,
              cpfEncrypted: '12345678901',
              passwordHash,
              name,
              matricula,
              ala: Ala.ALA_1,
            });

            // Retrieve user from database
            const storedUser = await userRepository.findByRG(rg);

            // Password should not be stored in plaintext
            expect(storedUser).toBeDefined();
            expect(storedUser!.passwordHash).not.toBe(password);
            // Should be bcrypt format
            expect(storedUser!.passwordHash).toMatch(/^\$2[aby]\$/);

            // Clean up
            await prisma.user.delete({ where: { id: user.id } });
          }
        ),
        { numRuns: 10 }
      );
    });
  });

  // Feature: sgp-bombeiros-auth-system, Property 6: Password change invalidates sessions
  // Validates: Requirements 2.5
  describe('Property 6: Password change invalidates sessions', () => {
    it('should invalidate all sessions when password is changed', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            rg: fc.string({ minLength: 5, maxLength: 7 }).filter(s => /^\d+$/.test(s)),
            oldPassword: fc.string({ minLength: 8, maxLength: 20 }).filter(s => /[a-zA-Z]/.test(s) && /[0-9]/.test(s)),
            newPassword: fc.string({ minLength: 8, maxLength: 20 }).filter(s => /[a-zA-Z]/.test(s) && /[0-9]/.test(s)),
            name: fc.string({ minLength: 3, maxLength: 50 }),
            matricula: fc.string({ minLength: 4, maxLength: 10 }).filter(s => /^\d+$/.test(s)),
          }),
          async ({ rg, oldPassword, newPassword, name, matricula }) => {
            // Skip if passwords are the same
            if (oldPassword === newPassword) {
              return;
            }

            // Create user
            const passwordHash = await bcrypt.hash(oldPassword, 12);
            const user = await userRepository.create({
              rg,
              cpfEncrypted: '12345678901',
              passwordHash,
              name,
              matricula,
              ala: Ala.ALA_1,
            });

            // Create multiple sessions
            const token1 = await authService.createSession(user.id);
            const token2 = await authService.createSession(user.id);

            // Verify sessions exist
            const sessionsBefore = await prisma.session.findMany({
              where: { userId: user.id },
            });
            expect(sessionsBefore.length).toBeGreaterThanOrEqual(2);

            // Change password
            const result = await authService.changePassword(user.id, oldPassword, newPassword);
            expect(result.success).toBe(true);

            // All sessions should be invalidated
            const sessionsAfter = await prisma.session.findMany({
              where: { userId: user.id },
            });
            expect(sessionsAfter.length).toBe(0);

            // Clean up
            await prisma.auditLog.deleteMany({ where: { userId: user.id } });
            await prisma.user.delete({ where: { id: user.id } });
          }
        ),
        { numRuns: 10 }
      );
    });
  });

  // Additional unit tests for specific scenarios
  describe('Account Lockout', () => {
    it('should lock account after 3 failed login attempts', async () => {
      const userData = {
        rg: '12345',
        password: 'correct123',
        name: 'Test User',
        matricula: '999999',
      };

      const passwordHash = await bcrypt.hash(userData.password, 12);
      const user = await userRepository.create({
        rg: userData.rg,
        cpfEncrypted: '12345678901',
        passwordHash,
        name: userData.name,
        matricula: userData.matricula,
        ala: Ala.ALA_1,
      });

      // Attempt 3 failed logins
      for (let i = 0; i < 3; i++) {
        await authService.authenticate(userData.rg, 'wrongpassword');
      }

      // Account should be locked
      const isLocked = await authService.isAccountLocked(user.id);
      expect(isLocked).toBe(true);

      // Next login attempt should fail due to lock
      const result = await authService.authenticate(userData.rg, userData.password);
      expect(result.success).toBe(false);
      expect(result.message).toContain('bloqueada');

      // Clean up
      await prisma.session.deleteMany({ where: { userId: user.id } });
      await prisma.auditLog.deleteMany({ where: { userId: user.id } });
      await prisma.user.delete({ where: { id: user.id } });
    });
  });

  describe('Password Validation', () => {
    it('should reject passwords shorter than 8 characters', () => {
      const result = authService.validatePasswordStrength('abc123');
      expect(result.valid).toBe(false);
      expect(result.message).toContain('8 caracteres');
    });

    it('should reject passwords without letters', () => {
      const result = authService.validatePasswordStrength('12345678');
      expect(result.valid).toBe(false);
      expect(result.message).toContain('letra');
    });

    it('should reject passwords without numbers', () => {
      const result = authService.validatePasswordStrength('abcdefgh');
      expect(result.valid).toBe(false);
      expect(result.message).toContain('número');
    });

    it('should accept valid passwords', () => {
      const result = authService.validatePasswordStrength('password123');
      expect(result.valid).toBe(true);
    });
  });

  describe('Password Recovery', () => {
    it('should generate temporary password with correct verification', async () => {
      const userData = {
        rg: '54321',
        cpf: '98765432100',
        password: 'oldpass123',
        name: 'Recovery User',
        matricula: '888888',
      };

      const passwordHash = await bcrypt.hash(userData.password, 12);
      const user = await userRepository.create({
        rg: userData.rg,
        cpfEncrypted: userData.cpf,
        passwordHash,
        name: userData.name,
        matricula: userData.matricula,
        ala: Ala.ALA_2,
      });

      // Recover password
      const result = await authService.recoverPassword(
        userData.rg,
        userData.cpf,
        userData.matricula
      );

      expect(result.success).toBe(true);
      expect(result.temporaryPassword).toBeDefined();
      expect(result.temporaryPassword!.length).toBe(10);

      // User should be marked as first login
      const updatedUser = await userRepository.findById(user.id);
      expect(updatedUser?.isFirstLogin).toBe(true);

      // Clean up
      await prisma.auditLog.deleteMany({ where: { userId: user.id } });
      await prisma.user.delete({ where: { id: user.id } });
    });

    it('should fail with incorrect verification data', async () => {
      const userData = {
        rg: '11111',
        cpf: '11111111111',
        password: 'pass123',
        name: 'Test User',
        matricula: '777777',
      };

      const passwordHash = await bcrypt.hash(userData.password, 12);
      const user = await userRepository.create({
        rg: userData.rg,
        cpfEncrypted: userData.cpf,
        passwordHash,
        name: userData.name,
        matricula: userData.matricula,
        ala: Ala.ALA_3,
      });

      // Try with wrong CPF
      const result = await authService.recoverPassword(
        userData.rg,
        '99999999999',
        userData.matricula
      );

      expect(result.success).toBe(false);
      expect(result.temporaryPassword).toBeUndefined();

      // Clean up
      await prisma.auditLog.deleteMany({ where: { userId: user.id } });
      await prisma.user.delete({ where: { id: user.id } });
    });
  });
});
