import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { PrismaClient, Ala } from '@prisma/client';
import { AuditLogRepository } from './AuditLogRepository';
import { UserRepository } from './UserRepository';

const prisma = new PrismaClient();
const auditLogRepository = new AuditLogRepository(prisma);
const userRepository = new UserRepository(prisma);

describe('AuditLogRepository', () => {
  let testUser: any;

  beforeEach(async () => {
    testUser = await userRepository.create({
      rg: 'TESTAUDIT001',
      cpfEncrypted: 'encrypted_cpf',
      passwordHash: 'hashed_password',
      name: 'Test Audit User',
      matricula: 'MATAUDIT001',
      ala: Ala.ALA_1,
    });
  });

  afterEach(async () => {
    await prisma.auditLog.deleteMany({
      where: {
        userId: testUser.id,
      },
    });

    await prisma.user.deleteMany({
      where: {
        rg: {
          startsWith: 'TESTAUDIT',
        },
      },
    });
  });

  describe('create', () => {
    it('should create audit log entry', async () => {
      const logData = {
        userId: testUser.id,
        actionType: 'LOGIN',
        description: 'User logged in',
        ipAddress: '192.168.1.1',
      };

      const log = await auditLogRepository.create(logData);

      expect(log).toBeDefined();
      expect(log.userId).toBe(testUser.id);
      expect(log.actionType).toBe('LOGIN');
      expect(log.description).toBe('User logged in');
      expect(log.ipAddress).toBe('192.168.1.1');
    });

    it('should create audit log with metadata', async () => {
      const logData = {
        userId: testUser.id,
        actionType: 'PERMUTA_CREATED',
        entityType: 'permuta',
        entityId: 123,
        description: 'Created new permuta',
        metadata: {
          dateOut: '2025-12-15',
          dateIn: '2025-12-17',
        },
      };

      const log = await auditLogRepository.create(logData);

      expect(log.metadata).toBeDefined();
      expect(log.entityType).toBe('permuta');
      expect(log.entityId).toBe(123);
    });

    it('should create audit log without user', async () => {
      const logData = {
        actionType: 'SYSTEM_EVENT',
        description: 'System maintenance',
      };

      const log = await auditLogRepository.create(logData);

      expect(log.userId).toBeNull();
      expect(log.actionType).toBe('SYSTEM_EVENT');
    });
  });

  describe('findById', () => {
    it('should find audit log by ID', async () => {
      const created = await auditLogRepository.create({
        userId: testUser.id,
        actionType: 'TEST_ACTION',
        description: 'Test description',
      });

      const found = await auditLogRepository.findById(created.id);

      expect(found).toBeDefined();
      expect(found?.id).toBe(created.id);
    });

    it('should return null for non-existent ID', async () => {
      const found = await auditLogRepository.findById(999999);
      expect(found).toBeNull();
    });
  });

  describe('findByUserId', () => {
    it('should find all audit logs for a user', async () => {
      await auditLogRepository.create({
        userId: testUser.id,
        actionType: 'ACTION_1',
        description: 'Description 1',
      });

      await auditLogRepository.create({
        userId: testUser.id,
        actionType: 'ACTION_2',
        description: 'Description 2',
      });

      const logs = await auditLogRepository.findByUserId(testUser.id);

      expect(logs.length).toBe(2);
      expect(logs.every(l => l.userId === testUser.id)).toBe(true);
    });

    it('should limit results when specified', async () => {
      await auditLogRepository.create({
        userId: testUser.id,
        actionType: 'ACTION_1',
        description: 'Description 1',
      });

      await auditLogRepository.create({
        userId: testUser.id,
        actionType: 'ACTION_2',
        description: 'Description 2',
      });

      const logs = await auditLogRepository.findByUserId(testUser.id, 1);

      expect(logs.length).toBe(1);
    });
  });

  describe('findByActionType', () => {
    it('should find audit logs by action type', async () => {
      await auditLogRepository.create({
        userId: testUser.id,
        actionType: 'LOGIN',
        description: 'User logged in',
      });

      await auditLogRepository.create({
        userId: testUser.id,
        actionType: 'LOGOUT',
        description: 'User logged out',
      });

      const logs = await auditLogRepository.findByActionType('LOGIN');

      expect(logs.length).toBeGreaterThanOrEqual(1);
      expect(logs.every(l => l.actionType === 'LOGIN')).toBe(true);
    });
  });

  describe('findByEntity', () => {
    it('should find audit logs by entity', async () => {
      await auditLogRepository.create({
        userId: testUser.id,
        actionType: 'PERMUTA_CREATED',
        entityType: 'permuta',
        entityId: 123,
        description: 'Created permuta',
      });

      await auditLogRepository.create({
        userId: testUser.id,
        actionType: 'PERMUTA_UPDATED',
        entityType: 'permuta',
        entityId: 123,
        description: 'Updated permuta',
      });

      const logs = await auditLogRepository.findByEntity('permuta', 123);

      expect(logs.length).toBe(2);
      expect(logs.every(l => l.entityType === 'permuta' && l.entityId === 123)).toBe(true);
    });
  });

  describe('findWithFilters', () => {
    it('should filter by action type', async () => {
      await auditLogRepository.create({
        userId: testUser.id,
        actionType: 'LOGIN',
        description: 'User logged in',
      });

      const logs = await auditLogRepository.findWithFilters({
        actionType: 'LOGIN',
      });

      expect(logs.length).toBeGreaterThanOrEqual(1);
    });

    it('should filter by date range', async () => {
      await auditLogRepository.create({
        userId: testUser.id,
        actionType: 'TEST_ACTION',
        description: 'Test',
      });

      const logs = await auditLogRepository.findWithFilters({
        startDate: new Date(Date.now() - 24 * 60 * 60 * 1000),
        endDate: new Date(Date.now() + 24 * 60 * 60 * 1000),
      });

      expect(logs.length).toBeGreaterThanOrEqual(1);
    });
  });

  describe('count', () => {
    it('should count all audit logs', async () => {
      await auditLogRepository.create({
        userId: testUser.id,
        actionType: 'TEST_ACTION',
        description: 'Test',
      });

      const count = await auditLogRepository.count();

      expect(count).toBeGreaterThanOrEqual(1);
    });

    it('should count with filters', async () => {
      await auditLogRepository.create({
        userId: testUser.id,
        actionType: 'SPECIFIC_ACTION',
        description: 'Test',
      });

      const count = await auditLogRepository.count({
        actionType: 'SPECIFIC_ACTION',
      });

      expect(count).toBeGreaterThanOrEqual(1);
    });
  });

  describe('findRecent', () => {
    it('should find recent audit logs', async () => {
      await auditLogRepository.create({
        userId: testUser.id,
        actionType: 'RECENT_ACTION',
        description: 'Recent test',
      });

      const logs = await auditLogRepository.findRecent(10);

      expect(logs.length).toBeGreaterThanOrEqual(1);
      expect(logs.length).toBeLessThanOrEqual(10);
    });
  });

  describe('deleteOlderThan', () => {
    it('should delete old audit logs', async () => {
      const oldLog = await auditLogRepository.create({
        userId: testUser.id,
        actionType: 'OLD_ACTION',
        description: 'Old log',
      });

      // Delete logs older than now (should delete the log we just created)
      const futureDate = new Date(Date.now() + 1000);
      const deletedCount = await auditLogRepository.deleteOlderThan(futureDate);

      expect(deletedCount).toBeGreaterThanOrEqual(1);

      const found = await auditLogRepository.findById(oldLog.id);
      expect(found).toBeNull();
    });
  });
});
