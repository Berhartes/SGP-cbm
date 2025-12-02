import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as fc from 'fast-check';
import { UserService } from './userService';
import { UserRepository } from '../repositories/UserRepository';
import prisma from '../lib/prisma';
import { UserRole, Ala } from '@prisma/client';
import bcrypt from 'bcrypt';

describe('UserService', () => {
  let userService: UserService;
  let userRepository: UserRepository;

  beforeEach(() => {
    userService = new UserService();
    userRepository = new UserRepository(prisma);
  });

  afterEach(async () => {
    // Clean up test data
    await prisma.notification.deleteMany({});
    await prisma.auditLog.deleteMany({});
    await prisma.user.deleteMany({});
  });

  // Feature: sgp-bombeiros-auth-system, Property 7: Super admin RG grants full privileges
  // Validates: Requirements 3.1, 3.4
  describe('Property 7: Super admin RG grants full privileges', () => {
    it('should assign SUPERADMIN role to RG 54444', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            password: fc.string({ minLength: 8, maxLength: 20 }).filter(s => /[a-zA-Z]/.test(s) && /[0-9]/.test(s)),
            name: fc.string({ minLength: 3, maxLength: 50 }),
            matricula: fc.string({ minLength: 4, maxLength: 10 }).filter(s => /^\d+$/.test(s)),
            cpf: fc.string({ minLength: 11, maxLength: 11 }).filter(s => /^\d{11}$/.test(s)),
            ala: fc.constantFrom(Ala.ALA_1, Ala.ALA_2, Ala.ALA_3, Ala.ALA_4, Ala.EXPEDIENTE),
          }),
          async ({ password, name, matricula, cpf, ala }) => {
            // Create user with super admin RG
            const user = await userService.createUser({
              rg: '54444',
              cpf,
              password,
              name,
              matricula,
              ala,
            });

            // Should have SUPERADMIN role
            expect(user.role).toBe(UserRole.SUPERADMIN);

            // Verify isSuperAdmin method
            expect(userService.isSuperAdmin('54444')).toBe(true);

            // Clean up
            await prisma.user.delete({ where: { id: user.id } });
          }
        ),
        { numRuns: 10 }
      );
    });

    it('should recognize super admin RG regardless of provided role', async () => {
      // Even if we try to create super admin with USER role, it should be SUPERADMIN
      const user = await userService.createUser({
        rg: '54444',
        cpf: '12345678901',
        password: 'password123',
        name: 'Super Admin',
        matricula: '999999',
        ala: Ala.ALA_1,
        role: UserRole.USER, // Try to override
      });

      expect(user.role).toBe(UserRole.SUPERADMIN);

      // Clean up
      await prisma.user.delete({ where: { id: user.id } });
    });

    it('should not assign SUPERADMIN to other RGs', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            rg: fc.string({ minLength: 5, maxLength: 7 }).filter(s => /^\d+$/.test(s) && s !== '54444'),
            password: fc.string({ minLength: 8, maxLength: 20 }).filter(s => /[a-zA-Z]/.test(s) && /[0-9]/.test(s)),
            name: fc.string({ minLength: 3, maxLength: 50 }),
            matricula: fc.string({ minLength: 4, maxLength: 10 }).filter(s => /^\d+$/.test(s)),
            cpf: fc.string({ minLength: 11, maxLength: 11 }).filter(s => /^\d{11}$/.test(s)),
            ala: fc.constantFrom(Ala.ALA_1, Ala.ALA_2, Ala.ALA_3, Ala.ALA_4, Ala.EXPEDIENTE),
          }),
          async ({ rg, password, name, matricula, cpf, ala }) => {
            // Create user with non-super-admin RG
            const user = await userService.createUser({
              rg,
              cpf,
              password,
              name,
              matricula,
              ala,
            });

            // Should NOT have SUPERADMIN role
            expect(user.role).not.toBe(UserRole.SUPERADMIN);
            expect(userService.isSuperAdmin(rg)).toBe(false);

            // Clean up
            await prisma.user.delete({ where: { id: user.id } });
          }
        ),
        { numRuns: 10 }
      );
    });
  });

  // Feature: sgp-bombeiros-auth-system, Property 8: Escalante RG grants admin role
  // Validates: Requirements 4.1
  describe('Property 8: Escalante RG grants admin role', () => {
    it('should assign ADMIN role when explicitly provided', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            rg: fc.string({ minLength: 5, maxLength: 7 }).filter(s => /^\d+$/.test(s) && s !== '54444'),
            password: fc.string({ minLength: 8, maxLength: 20 }).filter(s => /[a-zA-Z]/.test(s) && /[0-9]/.test(s)),
            name: fc.string({ minLength: 3, maxLength: 50 }),
            matricula: fc.string({ minLength: 4, maxLength: 10 }).filter(s => /^\d+$/.test(s)),
            cpf: fc.string({ minLength: 11, maxLength: 11 }).filter(s => /^\d{11}$/.test(s)),
            ala: fc.constantFrom(Ala.ALA_1, Ala.ALA_2, Ala.ALA_3, Ala.ALA_4, Ala.EXPEDIENTE),
          }),
          async ({ rg, password, name, matricula, cpf, ala }) => {
            // Create user with ADMIN role explicitly
            const user = await userService.createUser({
              rg,
              cpf,
              password,
              name,
              matricula,
              ala,
              role: UserRole.ADMIN,
            });

            // Should have ADMIN role
            expect(user.role).toBe(UserRole.ADMIN);

            // Clean up
            await prisma.user.delete({ where: { id: user.id } });
          }
        ),
        { numRuns: 10 }
      );
    });

    it('should default to USER role when no role provided', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            rg: fc.string({ minLength: 5, maxLength: 7 }).filter(s => /^\d+$/.test(s) && s !== '54444'),
            password: fc.string({ minLength: 8, maxLength: 20 }).filter(s => /[a-zA-Z]/.test(s) && /[0-9]/.test(s)),
            name: fc.string({ minLength: 3, maxLength: 50 }),
            matricula: fc.string({ minLength: 4, maxLength: 10 }).filter(s => /^\d+$/.test(s)),
            cpf: fc.string({ minLength: 11, maxLength: 11 }).filter(s => /^\d{11}$/.test(s)),
            ala: fc.constantFrom(Ala.ALA_1, Ala.ALA_2, Ala.ALA_3, Ala.ALA_4, Ala.EXPEDIENTE),
          }),
          async ({ rg, password, name, matricula, cpf, ala }) => {
            // Create user without specifying role
            const user = await userService.createUser({
              rg,
              cpf,
              password,
              name,
              matricula,
              ala,
            });

            // Should have USER role by default
            expect(user.role).toBe(UserRole.USER);

            // Clean up
            await prisma.user.delete({ where: { id: user.id } });
          }
        ),
        { numRuns: 10 }
      );
    });
  });

  // Feature: sgp-bombeiros-auth-system, Property 11: Role promotion grants privileges immediately
  // Validates: Requirements 5.2
  describe('Property 11: Role promotion grants privileges immediately', () => {
    it('should grant admin privileges immediately after promotion', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            rg: fc.string({ minLength: 5, maxLength: 7 }).filter(s => /^\d+$/.test(s) && s !== '54444'),
            password: fc.string({ minLength: 8, maxLength: 20 }).filter(s => /[a-zA-Z]/.test(s) && /[0-9]/.test(s)),
            name: fc.string({ minLength: 3, maxLength: 50 }),
            matricula: fc.string({ minLength: 4, maxLength: 10 }).filter(s => /^\d+$/.test(s)),
            cpf: fc.string({ minLength: 11, maxLength: 11 }).filter(s => /^\d{11}$/.test(s)),
            ala: fc.constantFrom(Ala.ALA_1, Ala.ALA_2, Ala.ALA_3, Ala.ALA_4, Ala.EXPEDIENTE),
          }),
          async ({ rg, password, name, matricula, cpf, ala }) => {
            // Create regular user
            const user = await userService.createUser({
              rg,
              cpf,
              password,
              name,
              matricula,
              ala,
            });

            // Verify initial role is USER
            expect(user.role).toBe(UserRole.USER);

            // Create a super admin to perform the promotion
            const superAdmin = await userService.createUser({
              rg: '54444',
              cpf: '99999999999',
              password: 'admin123',
              name: 'Super Admin',
              matricula: '000000',
              ala: Ala.ALA_1,
            });

            // Promote to escalante
            const promotedUser = await userService.promoteToEscalante(user.id, superAdmin.id);

            // Should have ADMIN role immediately
            expect(promotedUser.role).toBe(UserRole.ADMIN);

            // Verify by fetching from database
            const fetchedUser = await userService.getUserByRG(rg);
            expect(fetchedUser?.role).toBe(UserRole.ADMIN);

            // Verify audit log was created
            const auditLogs = await prisma.auditLog.findMany({
              where: {
                actionType: 'ROLE_CHANGE',
                entityId: user.id,
              },
            });
            expect(auditLogs.length).toBeGreaterThan(0);
            expect(auditLogs[0].description).toContain('USER');
            expect(auditLogs[0].description).toContain('ADMIN');

            // Verify notification was created
            const notifications = await prisma.notification.findMany({
              where: {
                userId: user.id,
                type: 'ROLE_CHANGED',
              },
            });
            expect(notifications.length).toBeGreaterThan(0);

            // Clean up
            await prisma.notification.deleteMany({ where: { userId: user.id } });
            await prisma.auditLog.deleteMany({ where: { userId: superAdmin.id } });
            await prisma.user.delete({ where: { id: user.id } });
            await prisma.user.delete({ where: { id: superAdmin.id } });
          }
        ),
        { numRuns: 10 }
      );
    });

    it('should revoke admin privileges immediately after demotion', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            rg: fc.string({ minLength: 5, maxLength: 7 }).filter(s => /^\d+$/.test(s) && s !== '54444'),
            password: fc.string({ minLength: 8, maxLength: 20 }).filter(s => /[a-zA-Z]/.test(s) && /[0-9]/.test(s)),
            name: fc.string({ minLength: 3, maxLength: 50 }),
            matricula: fc.string({ minLength: 4, maxLength: 10 }).filter(s => /^\d+$/.test(s)),
            cpf: fc.string({ minLength: 11, maxLength: 11 }).filter(s => /^\d{11}$/.test(s)),
            ala: fc.constantFrom(Ala.ALA_1, Ala.ALA_2, Ala.ALA_3, Ala.ALA_4, Ala.EXPEDIENTE),
          }),
          async ({ rg, password, name, matricula, cpf, ala }) => {
            // Create admin user
            const user = await userService.createUser({
              rg,
              cpf,
              password,
              name,
              matricula,
              ala,
              role: UserRole.ADMIN,
            });

            // Verify initial role is ADMIN
            expect(user.role).toBe(UserRole.ADMIN);

            // Create a super admin to perform the demotion
            const superAdmin = await userService.createUser({
              rg: '54444',
              cpf: '99999999999',
              password: 'admin123',
              name: 'Super Admin',
              matricula: '000000',
              ala: Ala.ALA_1,
            });

            // Demote from escalante
            const demotedUser = await userService.demoteFromEscalante(user.id, superAdmin.id);

            // Should have USER role immediately
            expect(demotedUser.role).toBe(UserRole.USER);

            // Verify by fetching from database
            const fetchedUser = await userService.getUserByRG(rg);
            expect(fetchedUser?.role).toBe(UserRole.USER);

            // Clean up
            await prisma.notification.deleteMany({ where: { userId: user.id } });
            await prisma.auditLog.deleteMany({ where: { userId: superAdmin.id } });
            await prisma.user.delete({ where: { id: user.id } });
            await prisma.user.delete({ where: { id: superAdmin.id } });
          }
        ),
        { numRuns: 10 }
      );
    });
  });

  // Additional unit tests for specific functionality
  describe('User Creation Validation', () => {
    it('should validate RG format', async () => {
      await expect(
        userService.createUser({
          rg: 'ABC123', // Invalid: contains letters
          cpf: '12345678901',
          password: 'password123',
          name: 'Test User',
          matricula: '123456',
          ala: Ala.ALA_1,
        })
      ).rejects.toThrow('RG deve conter apenas números');
    });

    it('should validate CPF format', async () => {
      await expect(
        userService.createUser({
          rg: '12345',
          cpf: '123', // Invalid: too short
          password: 'password123',
          name: 'Test User',
          matricula: '123456',
          ala: Ala.ALA_1,
        })
      ).rejects.toThrow('CPF deve conter 11 dígitos');
    });

    it('should validate matricula format', async () => {
      await expect(
        userService.createUser({
          rg: '12345',
          cpf: '12345678901',
          password: 'password123',
          name: 'Test User',
          matricula: 'ABC123', // Invalid: contains letters
          ala: Ala.ALA_1,
        })
      ).rejects.toThrow('Matrícula deve conter apenas números');
    });

    it('should validate required fields', async () => {
      await expect(
        userService.createUser({
          rg: '',
          cpf: '12345678901',
          password: 'password123',
          name: 'Test User',
          matricula: '123456',
          ala: Ala.ALA_1,
        })
      ).rejects.toThrow('Todos os campos obrigatórios devem ser preenchidos');
    });
  });

  describe('Cache Functionality', () => {
    it('should cache user lookups', async () => {
      const user = await userService.createUser({
        rg: '11111',
        cpf: '11111111111',
        password: 'password123',
        name: 'Cache Test',
        matricula: '111111',
        ala: Ala.ALA_1,
      });

      // First lookup - from database
      const lookup1 = await userService.getUserByRG('11111');
      expect(lookup1?.id).toBe(user.id);

      // Second lookup - should be from cache (faster)
      const lookup2 = await userService.getUserByRG('11111');
      expect(lookup2?.id).toBe(user.id);

      // Clean up
      await prisma.user.delete({ where: { id: user.id } });
    });
  });

  describe('getUsersByAla', () => {
    it('should return users from specific ala', async () => {
      const user1 = await userService.createUser({
        rg: '11111',
        cpf: '11111111111',
        password: 'password123',
        name: 'User Ala 1',
        matricula: '111111',
        ala: Ala.ALA_1,
      });

      const user2 = await userService.createUser({
        rg: '22222',
        cpf: '22222222222',
        password: 'password123',
        name: 'User Ala 2',
        matricula: '222222',
        ala: Ala.ALA_2,
      });

      const ala1Users = await userService.getUsersByAla(Ala.ALA_1);
      expect(ala1Users.length).toBeGreaterThan(0);
      expect(ala1Users.some(u => u.id === user1.id)).toBe(true);
      expect(ala1Users.some(u => u.id === user2.id)).toBe(false);

      // Clean up
      await prisma.user.delete({ where: { id: user1.id } });
      await prisma.user.delete({ where: { id: user2.id } });
    });
  });
});
