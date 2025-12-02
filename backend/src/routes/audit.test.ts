import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import { app } from '../index';
import prisma from '../lib/prisma';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';

describe('Audit Routes Integration Tests', () => {
  let adminToken: string;
  let userToken: string;
  let adminUserId: number;
  let regularUserId: number;

  beforeEach(async () => {
    // Clean up database
    await prisma.auditLog.deleteMany();
    await prisma.session.deleteMany();
    await prisma.user.deleteMany();

    // Create admin user
    const adminPasswordHash = await bcrypt.hash('Admin123', 12);
    const adminUser = await prisma.user.create({
      data: {
        rg: '11111',
        cpfEncrypted: '11111111111',
        passwordHash: adminPasswordHash,
        name: 'Admin User',
        matricula: 'ADM001',
        role: 'ADMIN',
        ala: 'ALA_1',
        isFirstLogin: false,
      },
    });
    adminUserId = adminUser.id;

    // Create regular user
    const userPasswordHash = await bcrypt.hash('User123', 12);
    const regularUser = await prisma.user.create({
      data: {
        rg: '22222',
        cpfEncrypted: '22222222222',
        passwordHash: userPasswordHash,
        name: 'Regular User',
        matricula: 'USR001',
        role: 'USER',
        ala: 'ALA_2',
        isFirstLogin: false,
      },
    });
    regularUserId = regularUser.id;

    // Generate tokens
    const secret = process.env.JWT_SECRET || 'test-secret-key';
    adminToken = jwt.sign(
      { id: adminUserId, rg: '11111', role: 'ADMIN' },
      secret,
      { expiresIn: '8h' }
    );
    userToken = jwt.sign(
      { id: regularUserId, rg: '22222', role: 'USER' },
      secret,
      { expiresIn: '8h' }
    );

    // Create some audit logs for testing
    await prisma.auditLog.createMany({
      data: [
        {
          userId: adminUserId,
          actionType: 'LOGIN_SUCCESS',
          description: 'Admin logged in',
          ipAddress: '127.0.0.1',
        },
        {
          userId: regularUserId,
          actionType: 'LOGIN_SUCCESS',
          description: 'User logged in',
          ipAddress: '127.0.0.1',
        },
        {
          userId: adminUserId,
          actionType: 'PERMUTA_CREATED',
          entityType: 'PERMUTA',
          entityId: 1,
          description: 'Created permuta #1',
        },
        {
          userId: adminUserId,
          actionType: 'ROLE_CHANGE',
          entityType: 'USER',
          entityId: regularUserId,
          description: 'Changed user role',
        },
      ],
    });
  });

  afterEach(async () => {
    await prisma.auditLog.deleteMany();
    await prisma.session.deleteMany();
    await prisma.user.deleteMany();
  });

  describe('GET /api/audit', () => {
    it('should return audit logs for admin users', async () => {
      const response = await request(app)
        .get('/api/audit')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('logs');
      expect(response.body).toHaveProperty('pagination');
      expect(Array.isArray(response.body.logs)).toBe(true);
      expect(response.body.logs.length).toBeGreaterThan(0);
      expect(response.body.pagination).toHaveProperty('page');
      expect(response.body.pagination).toHaveProperty('pageSize');
      expect(response.body.pagination).toHaveProperty('totalCount');
      expect(response.body.pagination).toHaveProperty('totalPages');
    });

    it('should deny access to non-admin users', async () => {
      const response = await request(app)
        .get('/api/audit')
        .set('Authorization', `Bearer ${userToken}`);

      expect(response.status).toBe(403);
      expect(response.body.error.code).toBe('FORBIDDEN');
    });

    it('should deny access without authentication', async () => {
      const response = await request(app).get('/api/audit');

      expect(response.status).toBe(401);
      expect(response.body.error.code).toBe('MISSING_TOKEN');
    });

    it('should filter logs by userId', async () => {
      const response = await request(app)
        .get('/api/audit')
        .query({ userId: regularUserId })
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(response.body.logs.length).toBeGreaterThan(0);
      
      // All logs should be for the specified user
      response.body.logs.forEach((log: any) => {
        if (log.userId) {
          expect(log.userId).toBe(regularUserId);
        }
      });
    });

    it('should filter logs by actionType', async () => {
      const response = await request(app)
        .get('/api/audit')
        .query({ actionType: 'LOGIN_SUCCESS' })
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(response.body.logs.length).toBeGreaterThan(0);
      
      // All logs should have the specified action type
      response.body.logs.forEach((log: any) => {
        expect(log.actionType).toBe('LOGIN_SUCCESS');
      });
    });

    it('should filter logs by entityType and entityId', async () => {
      const response = await request(app)
        .get('/api/audit')
        .query({ entityType: 'PERMUTA', entityId: 1 })
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      
      // All logs should have the specified entity
      response.body.logs.forEach((log: any) => {
        if (log.entityType) {
          expect(log.entityType).toBe('PERMUTA');
          expect(log.entityId).toBe(1);
        }
      });
    });

    it('should support pagination', async () => {
      const response = await request(app)
        .get('/api/audit')
        .query({ page: 1, pageSize: 2 })
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(response.body.logs.length).toBeLessThanOrEqual(2);
      expect(response.body.pagination.page).toBe(1);
      expect(response.body.pagination.pageSize).toBe(2);
    });

    it('should validate query parameters', async () => {
      const response = await request(app)
        .get('/api/audit')
        .query({ page: 'invalid' })
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should filter logs by date range', async () => {
      const startDate = new Date();
      startDate.setHours(0, 0, 0, 0);
      const endDate = new Date();
      endDate.setHours(23, 59, 59, 999);

      const response = await request(app)
        .get('/api/audit')
        .query({
          startDate: startDate.toISOString(),
          endDate: endDate.toISOString(),
        })
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(response.body.logs.length).toBeGreaterThan(0);
    });
  });
});
