import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import { app } from '../index';
import prisma from '../lib/prisma';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';

describe('Calendar Routes Integration Tests', () => {
  let userToken: string;
  let adminToken: string;
  let userId: number;
  let adminId: number;

  const testUser = {
    rg: '12345',
    cpf: '12345678901',
    password: 'Test123456',
    name: 'Test User',
    matricula: 'MAT001',
    role: 'USER' as const,
    ala: 'ALA_1' as const,
  };

  const testAdmin = {
    rg: '54321',
    cpf: '10987654321',
    password: 'Admin123456',
    name: 'Test Admin',
    matricula: 'MAT002',
    role: 'ADMIN' as const,
    ala: 'ALA_2' as const,
  };

  beforeEach(async () => {
    // Clean up database
    await prisma.monthStatus.deleteMany();
    await prisma.session.deleteMany();
    await prisma.auditLog.deleteMany();
    await prisma.user.deleteMany();

    // Create test user
    const passwordHash = await bcrypt.hash(testUser.password, 12);
    const user = await prisma.user.create({
      data: {
        rg: testUser.rg,
        cpfEncrypted: testUser.cpf,
        passwordHash,
        name: testUser.name,
        matricula: testUser.matricula,
        role: testUser.role,
        ala: testUser.ala,
        isFirstLogin: false,
      },
    });
    userId = user.id;

    // Create test admin
    const adminPasswordHash = await bcrypt.hash(testAdmin.password, 12);
    const admin = await prisma.user.create({
      data: {
        rg: testAdmin.rg,
        cpfEncrypted: testAdmin.cpf,
        passwordHash: adminPasswordHash,
        name: testAdmin.name,
        matricula: testAdmin.matricula,
        role: testAdmin.role,
        ala: testAdmin.ala,
        isFirstLogin: false,
      },
    });
    adminId = admin.id;

    // Generate tokens
    const secret = process.env.JWT_SECRET || 'test-secret-key';
    userToken = jwt.sign(
      { id: userId, rg: testUser.rg, role: testUser.role },
      secret,
      { expiresIn: '8h' }
    );
    adminToken = jwt.sign(
      { id: adminId, rg: testAdmin.rg, role: testAdmin.role },
      secret,
      { expiresIn: '8h' }
    );
  });

  afterEach(async () => {
    // Clean up after tests
    await prisma.monthStatus.deleteMany();
    await prisma.session.deleteMany();
    await prisma.auditLog.deleteMany();
    await prisma.user.deleteMany();
  });

  describe('GET /api/calendar/:year/:month', () => {
    it('should return month status and dates for authenticated user', async () => {
      const response = await request(app)
        .get('/api/calendar/2025/12')
        .set('Authorization', `Bearer ${userToken}`);

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('monthStatus');
      expect(response.body).toHaveProperty('dates');
      expect(response.body.monthStatus.year).toBe(2025);
      expect(response.body.monthStatus.month).toBe(12);
      expect(response.body.monthStatus.status).toBe('open'); // Default status
      expect(Array.isArray(response.body.dates)).toBe(true);
      expect(response.body.dates.length).toBeGreaterThan(0);
      
      // Check date structure
      const firstDate = response.body.dates[0];
      expect(firstDate).toHaveProperty('date');
      expect(firstDate).toHaveProperty('ala');
      expect(firstDate).toHaveProperty('dayOfWeek');
      expect(firstDate.ala).toBeGreaterThanOrEqual(1);
      expect(firstDate.ala).toBeLessThanOrEqual(4);
    });

    it('should reject request without authentication', async () => {
      const response = await request(app).get('/api/calendar/2025/12');

      expect(response.status).toBe(401);
      expect(response.body.error.code).toBe('MISSING_TOKEN');
    });

    it('should validate year parameter', async () => {
      const response = await request(app)
        .get('/api/calendar/1999/12')
        .set('Authorization', `Bearer ${userToken}`);

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should validate month parameter', async () => {
      const response = await request(app)
        .get('/api/calendar/2025/13')
        .set('Authorization', `Bearer ${userToken}`);

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should return locked status when month is locked', async () => {
      // Lock the month first
      await prisma.monthStatus.create({
        data: {
          year: 2025,
          month: 12,
          status: 'LOCKED',
          lockedBy: adminId,
          lockedAt: new Date(),
        },
      });

      const response = await request(app)
        .get('/api/calendar/2025/12')
        .set('Authorization', `Bearer ${userToken}`);

      expect(response.status).toBe(200);
      expect(response.body.monthStatus.status).toBe('locked');
      expect(response.body.monthStatus.lockedBy).toBe(adminId);
    });
  });

  describe('PUT /api/calendar/:year/:month/status', () => {
    it('should allow admin to lock a month', async () => {
      const response = await request(app)
        .put('/api/calendar/2025/12/status')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ status: 'locked' });

      expect(response.status).toBe(200);
      expect(response.body.status).toBe('locked');
      expect(response.body.lockedBy).toBe(adminId);
      expect(response.body.lockedAt).toBeDefined();

      // Verify audit log was created
      const auditLog = await prisma.auditLog.findFirst({
        where: {
          userId: adminId,
          actionType: 'MONTH_STATUS_CHANGE',
        },
      });
      expect(auditLog).toBeDefined();
    });

    it('should allow admin to unlock a month', async () => {
      // Lock the month first
      await prisma.monthStatus.create({
        data: {
          year: 2025,
          month: 12,
          status: 'LOCKED',
          lockedBy: adminId,
          lockedAt: new Date(),
        },
      });

      const response = await request(app)
        .put('/api/calendar/2025/12/status')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ status: 'open' });

      expect(response.status).toBe(200);
      expect(response.body.status).toBe('open');
      expect(response.body.lockedBy).toBeUndefined();
    });

    it('should reject non-admin users', async () => {
      const response = await request(app)
        .put('/api/calendar/2025/12/status')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ status: 'locked' });

      expect(response.status).toBe(403);
      expect(response.body.error.code).toBe('FORBIDDEN');
    });

    it('should validate status value', async () => {
      const response = await request(app)
        .put('/api/calendar/2025/12/status')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ status: 'invalid' });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should reject request without authentication', async () => {
      const response = await request(app)
        .put('/api/calendar/2025/12/status')
        .send({ status: 'locked' });

      expect(response.status).toBe(401);
    });
  });

  describe('GET /api/calendar/ala/:date', () => {
    it('should calculate ala for a specific date', async () => {
      const response = await request(app)
        .get('/api/calendar/ala/2025-11-28')
        .set('Authorization', `Bearer ${userToken}`);

      expect(response.status).toBe(200);
      expect(response.body.date).toBe('2025-11-28');
      expect(response.body.ala).toBe(4); // Reference date is Ala 4
    });

    it('should calculate ala for dates after reference', async () => {
      const response = await request(app)
        .get('/api/calendar/ala/2025-11-29')
        .set('Authorization', `Bearer ${userToken}`);

      expect(response.status).toBe(200);
      expect(response.body.ala).toBe(1); // Next day after Ala 4
    });

    it('should calculate ala for dates before reference', async () => {
      const response = await request(app)
        .get('/api/calendar/ala/2025-11-27')
        .set('Authorization', `Bearer ${userToken}`);

      expect(response.status).toBe(200);
      expect(response.body.ala).toBe(3); // Day before Ala 4
    });

    it('should validate date format', async () => {
      const response = await request(app)
        .get('/api/calendar/ala/invalid-date')
        .set('Authorization', `Bearer ${userToken}`);

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should reject invalid date', async () => {
      const response = await request(app)
        .get('/api/calendar/ala/2025-13-45')
        .set('Authorization', `Bearer ${userToken}`);

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('INVALID_DATE');
    });

    it('should reject request without authentication', async () => {
      const response = await request(app).get('/api/calendar/ala/2025-11-28');

      expect(response.status).toBe(401);
    });
  });

  describe('GET /api/calendar/user/:userId/dates', () => {
    it('should return service dates for user', async () => {
      const response = await request(app)
        .get(`/api/calendar/user/${userId}/dates`)
        .query({
          startDate: '2025-11-01',
          endDate: '2025-11-30',
        })
        .set('Authorization', `Bearer ${userToken}`);

      expect(response.status).toBe(200);
      expect(response.body.userId).toBe(userId);
      expect(response.body.startDate).toBe('2025-11-01');
      expect(response.body.endDate).toBe('2025-11-30');
      expect(Array.isArray(response.body.dates)).toBe(true);
      
      // User is in Ala 1, so should have dates where Ala 1 is on duty
      expect(response.body.dates.length).toBeGreaterThan(0);
    });

    it('should allow admin to view other users dates', async () => {
      const response = await request(app)
        .get(`/api/calendar/user/${userId}/dates`)
        .query({
          startDate: '2025-11-01',
          endDate: '2025-11-30',
        })
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(response.body.userId).toBe(userId);
    });

    it('should reject non-admin users viewing other users dates', async () => {
      const response = await request(app)
        .get(`/api/calendar/user/${adminId}/dates`)
        .query({
          startDate: '2025-11-01',
          endDate: '2025-11-30',
        })
        .set('Authorization', `Bearer ${userToken}`);

      expect(response.status).toBe(403);
      expect(response.body.error.code).toBe('FORBIDDEN');
    });

    it('should require startDate and endDate', async () => {
      const response = await request(app)
        .get(`/api/calendar/user/${userId}/dates`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should validate date range', async () => {
      const response = await request(app)
        .get(`/api/calendar/user/${userId}/dates`)
        .query({
          startDate: '2025-11-30',
          endDate: '2025-11-01',
        })
        .set('Authorization', `Bearer ${userToken}`);

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('INVALID_DATE_RANGE');
    });

    it('should reject invalid dates', async () => {
      const response = await request(app)
        .get(`/api/calendar/user/${userId}/dates`)
        .query({
          startDate: 'invalid',
          endDate: '2025-11-30',
        })
        .set('Authorization', `Bearer ${userToken}`);

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('INVALID_DATE');
    });

    it('should reject request without authentication', async () => {
      const response = await request(app)
        .get(`/api/calendar/user/${userId}/dates`)
        .query({
          startDate: '2025-11-01',
          endDate: '2025-11-30',
        });

      expect(response.status).toBe(401);
    });
  });
});
