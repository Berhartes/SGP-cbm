import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { AuditService } from './auditService';
import { UserService } from './userService';
import prisma from '../lib/prisma';
import * as fc from 'fast-check';
import { Ala, UserRole } from '@prisma/client';

describe('AuditService', () => {
  let auditService: AuditService;
  let userService: UserService;

  beforeEach(async () => {
    auditService = new AuditService();
    userService = new UserService();

    // Clean up test data
    await prisma.auditLog.deleteMany({});
    await prisma.user.deleteMany({
      where: {
        rg: {
          startsWith: 'TEST',
        },
      },
    });
  });

  afterEach(async () => {
    // Clean up test data
    await prisma.auditLog.deleteMany({});
    await prisma.user.deleteMany({
      where: {
        rg: {
          startsWith: 'TEST',
        },
      },
    });
  });

  describe('Property 34: Login/logout events are audited', () => {
    // Feature: sgp-bombeiros-auth-system, Property 34: Login/logout events are audited
    // Validates: Requirements 12.1
    it('should audit all login events with IP and user agent', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            rg: fc.string({ minLength: 5, maxLength: 10 }).map(s => `TEST${s}`),
            name: fc.string({ minLength: 3, maxLength: 50 }),
            cpf: fc.string({ minLength: 11, maxLength: 11 }).map(s => s.replace(/\D/g, '0').slice(0, 11)),
            matricula: fc.string({ minLength: 4, maxLength: 10 }).map(s => `TEST${s}`),
            ipAddress: fc.ipV4(),
            userAgent: fc.string({ minLength: 10, maxLength: 100 }),
            success: fc.boolean(),
          }),
          async (data) => {
            let userId: number | undefined;

            // Create user if login is successful
            if (data.success) {
              const user = await userService.createUser({
                rg: data.rg,
                cpf: data.cpf,
                password: 'Test123456',
                name: data.name,
                matricula: data.matricula,
                ala: Ala.ALA_1,
              });
              userId = user.id;
            }

            // Get count before logging
            const countBefore = await auditService.getLogCount();

            // Log the login event
            await auditService.logLogin({
              userId,
              success: data.success,
              rg: data.rg,
              ipAddress: data.ipAddress,
              userAgent: data.userAgent,
            });

            // Get count after logging
            const countAfter = await auditService.getLogCount();

            // Verify that a log entry was created
            expect(countAfter).toBe(countBefore + 1);

            // Get the most recent log
            const recentLogs = await auditService.getRecentLogs(1);
            expect(recentLogs.length).toBe(1);

            const log = recentLogs[0];

            // Verify log contains required information
            expect(log.actionType).toBe(data.success ? 'LOGIN_SUCCESS' : 'LOGIN_FAILED');
            expect(log.ipAddress).toBe(data.ipAddress);
            expect(log.description).toContain(data.rg);

            // Verify metadata contains user agent
            if (log.metadata && typeof log.metadata === 'object') {
              expect((log.metadata as any).userAgent).toBe(data.userAgent);
            }
          }
        ),
        { numRuns: 20 } // Reduced for faster tests
      );
    });

    // Feature: sgp-bombeiros-auth-system, Property 34: Login/logout events are audited
    // Validates: Requirements 12.1
    it('should audit all logout events with IP address', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            rg: fc.string({ minLength: 5, maxLength: 10 }).map(s => `TEST${s}`),
            name: fc.string({ minLength: 3, maxLength: 50 }),
            cpf: fc.string({ minLength: 11, maxLength: 11 }).map(s => s.replace(/\D/g, '0').slice(0, 11)),
            matricula: fc.string({ minLength: 4, maxLength: 10 }).map(s => `TEST${s}`),
            ipAddress: fc.ipV4(),
          }),
          async (data) => {
            // Create a test user
            const user = await userService.createUser({
              rg: data.rg,
              cpf: data.cpf,
              password: 'Test123456',
              name: data.name,
              matricula: data.matricula,
              ala: Ala.ALA_1,
            });

            // Get count before logging
            const countBefore = await auditService.getLogCount();

            // Log the logout event
            await auditService.logLogout(user.id, data.ipAddress);

            // Get count after logging
            const countAfter = await auditService.getLogCount();

            // Verify that a log entry was created
            expect(countAfter).toBe(countBefore + 1);

            // Get the most recent log
            const recentLogs = await auditService.getRecentLogs(1);
            expect(recentLogs.length).toBe(1);

            const log = recentLogs[0];

            // Verify log contains required information
            expect(log.actionType).toBe('LOGOUT');
            expect(log.userId).toBe(user.id);
            expect(log.ipAddress).toBe(data.ipAddress);
            expect(log.description).toContain(data.name);
            expect(log.description).toContain(data.rg);
          }
        ),
        { numRuns: 20 } // Reduced for faster tests
      );
    });
  });

  describe('logAction', () => {
    it('should log generic actions', async () => {
      const countBefore = await auditService.getLogCount();

      await auditService.logAction({
        actionType: 'TEST_ACTION',
        description: 'Test action description',
        ipAddress: '192.168.1.1',
      });

      const countAfter = await auditService.getLogCount();
      expect(countAfter).toBe(countBefore + 1);

      const recentLogs = await auditService.getRecentLogs(1);
      expect(recentLogs[0].actionType).toBe('TEST_ACTION');
      expect(recentLogs[0].description).toBe('Test action description');
    });
  });

  describe('Property 35: Permuta actions are audited', () => {
    // Feature: sgp-bombeiros-auth-system, Property 35: Permuta actions are audited
    // Validates: Requirements 12.2
    it('should audit all permuta creation, modification, and homologation actions', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            rg: fc.string({ minLength: 5, maxLength: 10 }).map(s => `TEST${s}`),
            name: fc.string({ minLength: 3, maxLength: 50 }),
            cpf: fc.string({ minLength: 11, maxLength: 11 }).map(s => s.replace(/\D/g, '0').slice(0, 11)),
            matricula: fc.string({ minLength: 4, maxLength: 10 }).map(s => `TEST${s}`),
            permutaId: fc.integer({ min: 1, max: 10000 }),
            action: fc.constantFrom('CREATED', 'MODIFIED', 'HOMOLOGATED', 'CANCELLED'),
            ipAddress: fc.ipV4(),
          }),
          async (data) => {
            // Create a test user
            const user = await userService.createUser({
              rg: data.rg,
              cpf: data.cpf,
              password: 'Test123456',
              name: data.name,
              matricula: data.matricula,
              ala: Ala.ALA_1,
            });

            // Get count before logging
            const countBefore = await auditService.getLogCount();

            // Log the permuta action
            await auditService.logPermutaAction({
              permutaId: data.permutaId,
              userId: user.id,
              action: data.action,
              ipAddress: data.ipAddress,
            });

            // Get count after logging
            const countAfter = await auditService.getLogCount();

            // Verify that a log entry was created
            expect(countAfter).toBe(countBefore + 1);

            // Get the most recent log
            const recentLogs = await auditService.getRecentLogs(1);
            expect(recentLogs.length).toBe(1);

            const log = recentLogs[0];

            // Verify log contains required information
            expect(log.actionType).toBe(`PERMUTA_${data.action}`);
            expect(log.userId).toBe(user.id);
            expect(log.entityType).toBe('PERMUTA');
            expect(log.entityId).toBe(data.permutaId);
            expect(log.ipAddress).toBe(data.ipAddress);
            expect(log.description).toContain(data.name);
            expect(log.description).toContain(data.action);
            expect(log.description).toContain(data.permutaId.toString());
          }
        ),
        { numRuns: 20 } // Reduced for faster tests
      );
    });
  });

  describe('Property 12: Role changes are audited', () => {
    // Feature: sgp-bombeiros-auth-system, Property 12: Role changes are audited
    // Validates: Requirements 5.4
    it('should audit all role change operations with admin and target user info', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            adminRg: fc.string({ minLength: 5, maxLength: 10 }).map(s => `ADMIN${s}`),
            adminName: fc.string({ minLength: 3, maxLength: 50 }),
            targetRg: fc.string({ minLength: 5, maxLength: 10 }).map(s => `USER${s}`),
            targetName: fc.string({ minLength: 3, maxLength: 50 }),
            oldRole: fc.constantFrom('USER', 'ADMIN'),
            newRole: fc.constantFrom('USER', 'ADMIN', 'SUPERADMIN'),
          }),
          async (data) => {
            // Skip if roles are the same
            if (data.oldRole === data.newRole) {
              return;
            }

            // Create admin user
            const admin = await userService.createUser({
              rg: data.adminRg,
              cpf: '11111111111',
              password: 'Admin123456',
              name: data.adminName,
              matricula: `ADMIN${data.adminRg}`,
              ala: Ala.ALA_1,
              role: UserRole.SUPERADMIN,
            });

            // Create target user
            const targetUser = await userService.createUser({
              rg: data.targetRg,
              cpf: '22222222222',
              password: 'User123456',
              name: data.targetName,
              matricula: `USER${data.targetRg}`,
              ala: Ala.ALA_2,
              role: data.oldRole as UserRole,
            });

            // Get count before logging
            const countBefore = await auditService.getLogCount();

            // Log the role change
            await auditService.logRoleChange({
              targetUserId: targetUser.id,
              adminId: admin.id,
              oldRole: data.oldRole,
              newRole: data.newRole,
            });

            // Get count after logging
            const countAfter = await auditService.getLogCount();

            // Verify that a log entry was created
            expect(countAfter).toBe(countBefore + 1);

            // Get the most recent log
            const recentLogs = await auditService.getRecentLogs(1);
            expect(recentLogs.length).toBe(1);

            const log = recentLogs[0];

            // Verify log contains required information
            expect(log.actionType).toBe('ROLE_CHANGE');
            expect(log.userId).toBe(admin.id);
            expect(log.entityType).toBe('USER');
            expect(log.entityId).toBe(targetUser.id);
            expect(log.description).toContain(data.adminName);
            expect(log.description).toContain(data.targetName);
            expect(log.description).toContain(data.oldRole);
            expect(log.description).toContain(data.newRole);

            // Verify metadata contains role change details
            if (log.metadata && typeof log.metadata === 'object') {
              expect((log.metadata as any).targetUserId).toBe(targetUser.id);
              expect((log.metadata as any).oldRole).toBe(data.oldRole);
              expect((log.metadata as any).newRole).toBe(data.newRole);
            }
          }
        ),
        { numRuns: 20 } // Reduced for faster tests
      );
    });
  });

  describe('logAction', () => {
    it('should log generic actions', async () => {
      const countBefore = await auditService.getLogCount();

      await auditService.logAction({
        actionType: 'TEST_ACTION',
        description: 'Test action description',
        ipAddress: '192.168.1.1',
      });

      const countAfter = await auditService.getLogCount();
      expect(countAfter).toBe(countBefore + 1);

      const recentLogs = await auditService.getRecentLogs(1);
      expect(recentLogs[0].actionType).toBe('TEST_ACTION');
      expect(recentLogs[0].description).toBe('Test action description');
    });
  });

  describe('queryLogs', () => {
    it('should query logs with filters and pagination', async () => {
      // Create some test logs
      await auditService.logAction({
        actionType: 'TEST_ACTION_1',
        description: 'Test 1',
      });

      await auditService.logAction({
        actionType: 'TEST_ACTION_2',
        description: 'Test 2',
      });

      // Query all logs
      const result = await auditService.queryLogs({
        page: 1,
        pageSize: 10,
      });

      expect(result.logs.length).toBeGreaterThanOrEqual(2);
      expect(result.pagination.page).toBe(1);
      expect(result.pagination.pageSize).toBe(10);
    });

    it('should filter logs by action type', async () => {
      await auditService.logAction({
        actionType: 'SPECIFIC_ACTION',
        description: 'Specific action',
      });

      await auditService.logAction({
        actionType: 'OTHER_ACTION',
        description: 'Other action',
      });

      const result = await auditService.queryLogs({
        filters: {
          actionType: 'SPECIFIC_ACTION',
        },
      });

      expect(result.logs.length).toBeGreaterThanOrEqual(1);
      expect(result.logs.every(log => log.actionType === 'SPECIFIC_ACTION')).toBe(true);
    });
  });
});
