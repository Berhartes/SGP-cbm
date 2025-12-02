import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import { app } from '../index';
import prisma from '../lib/prisma';
import bcrypt from 'bcrypt';

describe('Auth Routes Integration Tests', () => {
  // Test user data
  const testUser = {
    rg: '12345',
    cpf: '12345678901',
    password: 'Test123456',
    name: 'Test User',
    matricula: 'MAT001',
    role: 'USER' as const,
    ala: 'ALA_1' as const,
  };

  beforeEach(async () => {
    // Clean up database
    await prisma.session.deleteMany();
    await prisma.auditLog.deleteMany();
    await prisma.user.deleteMany();

    // Create test user
    const passwordHash = await bcrypt.hash(testUser.password, 12);
    await prisma.user.create({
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
  });

  afterEach(async () => {
    // Clean up after tests
    await prisma.session.deleteMany();
    await prisma.auditLog.deleteMany();
    await prisma.user.deleteMany();
  });

  describe('POST /api/auth/login', () => {
    it('should authenticate user with valid credentials', async () => {
      const response = await request(app)
        .post('/api/auth/login')
        .send({
          rg: testUser.rg,
          password: testUser.password,
        });

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('token');
      expect(response.body).toHaveProperty('user');
      expect(response.body.user.rg).toBe(testUser.rg);
      expect(response.body.user.name).toBe(testUser.name);
      expect(response.body.user).not.toHaveProperty('passwordHash');
    });

    it('should reject login with invalid RG', async () => {
      const response = await request(app)
        .post('/api/auth/login')
        .send({
          rg: 'invalid-rg',
          password: testUser.password,
        });

      expect(response.status).toBe(401);
      expect(response.body.error.code).toBe('AUTHENTICATION_FAILED');
    });

    it('should reject login with invalid password', async () => {
      const response = await request(app)
        .post('/api/auth/login')
        .send({
          rg: testUser.rg,
          password: 'wrong-password',
        });

      expect(response.status).toBe(401);
      expect(response.body.error.code).toBe('AUTHENTICATION_FAILED');
    });

    it('should lock account after 3 failed login attempts', async () => {
      // First failed attempt
      await request(app)
        .post('/api/auth/login')
        .send({
          rg: testUser.rg,
          password: 'wrong-password',
        });

      // Second failed attempt
      await request(app)
        .post('/api/auth/login')
        .send({
          rg: testUser.rg,
          password: 'wrong-password',
        });

      // Third failed attempt
      await request(app)
        .post('/api/auth/login')
        .send({
          rg: testUser.rg,
          password: 'wrong-password',
        });

      // Fourth attempt should be blocked due to lockout
      const response = await request(app)
        .post('/api/auth/login')
        .send({
          rg: testUser.rg,
          password: testUser.password, // Even with correct password
        });

      expect(response.status).toBe(401);
      expect(response.body.error.message).toContain('bloqueada');
    });

    it('should reject login with missing RG', async () => {
      const response = await request(app)
        .post('/api/auth/login')
        .send({
          password: testUser.password,
        });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should reject login with missing password', async () => {
      const response = await request(app)
        .post('/api/auth/login')
        .send({
          rg: testUser.rg,
        });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('POST /api/auth/logout', () => {
    it('should logout authenticated user', async () => {
      // First login
      const loginResponse = await request(app)
        .post('/api/auth/login')
        .send({
          rg: testUser.rg,
          password: testUser.password,
        });

      const token = loginResponse.body.token;

      // Then logout
      const logoutResponse = await request(app)
        .post('/api/auth/logout')
        .set('Authorization', `Bearer ${token}`);

      expect(logoutResponse.status).toBe(200);
      expect(logoutResponse.body.message).toContain('sucesso');

      // Verify session was deleted
      const session = await prisma.session.findFirst({
        where: { token },
      });
      expect(session).toBeNull();
    });

    it('should reject logout without token', async () => {
      const response = await request(app).post('/api/auth/logout');

      expect(response.status).toBe(401);
      expect(response.body.error.code).toBe('MISSING_TOKEN');
    });

    it('should reject logout with invalid token', async () => {
      const response = await request(app)
        .post('/api/auth/logout')
        .set('Authorization', 'Bearer invalid-token');

      expect(response.status).toBe(401);
      expect(response.body.error.code).toBe('INVALID_TOKEN');
    });
  });

  describe('POST /api/auth/change-password', () => {
    it('should change password with valid credentials', async () => {
      // First login
      const loginResponse = await request(app)
        .post('/api/auth/login')
        .send({
          rg: testUser.rg,
          password: testUser.password,
        });

      const token = loginResponse.body.token;

      // Change password
      const changeResponse = await request(app)
        .post('/api/auth/change-password')
        .set('Authorization', `Bearer ${token}`)
        .send({
          currentPassword: testUser.password,
          newPassword: 'NewPass123',
        });

      expect(changeResponse.status).toBe(200);
      expect(changeResponse.body.message).toContain('sucesso');

      // Verify old token is invalidated
      const oldSession = await prisma.session.findFirst({
        where: { token },
      });
      expect(oldSession).toBeNull();

      // Verify can login with new password
      const newLoginResponse = await request(app)
        .post('/api/auth/login')
        .send({
          rg: testUser.rg,
          password: 'NewPass123',
        });

      expect(newLoginResponse.status).toBe(200);
    });

    it('should reject password change with incorrect current password', async () => {
      // First login
      const loginResponse = await request(app)
        .post('/api/auth/login')
        .send({
          rg: testUser.rg,
          password: testUser.password,
        });

      const token = loginResponse.body.token;

      // Try to change password with wrong current password
      const changeResponse = await request(app)
        .post('/api/auth/change-password')
        .set('Authorization', `Bearer ${token}`)
        .send({
          currentPassword: 'wrong-password',
          newPassword: 'NewPass123',
        });

      expect(changeResponse.status).toBe(400);
      expect(changeResponse.body.error.message).toContain('incorreta');
    });

    it('should reject weak new password (too short)', async () => {
      // First login
      const loginResponse = await request(app)
        .post('/api/auth/login')
        .send({
          rg: testUser.rg,
          password: testUser.password,
        });

      const token = loginResponse.body.token;

      // Try to change to weak password
      const changeResponse = await request(app)
        .post('/api/auth/change-password')
        .set('Authorization', `Bearer ${token}`)
        .send({
          currentPassword: testUser.password,
          newPassword: 'short',
        });

      expect(changeResponse.status).toBe(400);
      expect(changeResponse.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should reject new password without letters', async () => {
      // First login
      const loginResponse = await request(app)
        .post('/api/auth/login')
        .send({
          rg: testUser.rg,
          password: testUser.password,
        });

      const token = loginResponse.body.token;

      // Try to change to password without letters
      const changeResponse = await request(app)
        .post('/api/auth/change-password')
        .set('Authorization', `Bearer ${token}`)
        .send({
          currentPassword: testUser.password,
          newPassword: '12345678',
        });

      expect(changeResponse.status).toBe(400);
      expect(changeResponse.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should reject new password without numbers', async () => {
      // First login
      const loginResponse = await request(app)
        .post('/api/auth/login')
        .send({
          rg: testUser.rg,
          password: testUser.password,
        });

      const token = loginResponse.body.token;

      // Try to change to password without numbers
      const changeResponse = await request(app)
        .post('/api/auth/change-password')
        .set('Authorization', `Bearer ${token}`)
        .send({
          currentPassword: testUser.password,
          newPassword: 'abcdefgh',
        });

      expect(changeResponse.status).toBe(400);
      expect(changeResponse.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should reject password change without authentication', async () => {
      const response = await request(app)
        .post('/api/auth/change-password')
        .send({
          currentPassword: testUser.password,
          newPassword: 'NewPass123',
        });

      expect(response.status).toBe(401);
      expect(response.body.error.code).toBe('MISSING_TOKEN');
    });
  });

  describe('POST /api/auth/recover-password', () => {
    it('should recover password with valid credentials', async () => {
      const response = await request(app)
        .post('/api/auth/recover-password')
        .send({
          rg: testUser.rg,
          cpf: testUser.cpf,
          matricula: testUser.matricula,
        });

      expect(response.status).toBe(200);
      expect(response.body.message).toContain('sucesso');
      expect(response.body).toHaveProperty('temporaryPassword');
      expect(response.body.temporaryPassword).toBeTruthy();

      // Verify user is marked as first login
      const user = await prisma.user.findUnique({
        where: { rg: testUser.rg },
      });
      expect(user?.isFirstLogin).toBe(true);

      // Verify can login with temporary password
      const loginResponse = await request(app)
        .post('/api/auth/login')
        .send({
          rg: testUser.rg,
          password: response.body.temporaryPassword,
        });

      expect(loginResponse.status).toBe(200);
    });

    it('should reject recovery with invalid RG', async () => {
      const response = await request(app)
        .post('/api/auth/recover-password')
        .send({
          rg: 'invalid-rg',
          cpf: testUser.cpf,
          matricula: testUser.matricula,
        });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('RECOVERY_FAILED');
    });

    it('should reject recovery with invalid CPF', async () => {
      const response = await request(app)
        .post('/api/auth/recover-password')
        .send({
          rg: testUser.rg,
          cpf: 'wrong-cpf',
          matricula: testUser.matricula,
        });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('RECOVERY_FAILED');
    });

    it('should reject recovery with invalid matricula', async () => {
      const response = await request(app)
        .post('/api/auth/recover-password')
        .send({
          rg: testUser.rg,
          cpf: testUser.cpf,
          matricula: 'wrong-matricula',
        });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('RECOVERY_FAILED');
    });

    it('should reject recovery with missing fields', async () => {
      const response = await request(app)
        .post('/api/auth/recover-password')
        .send({
          rg: testUser.rg,
        });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('GET /api/auth/me', () => {
    it('should return current user data', async () => {
      // First login
      const loginResponse = await request(app)
        .post('/api/auth/login')
        .send({
          rg: testUser.rg,
          password: testUser.password,
        });

      const token = loginResponse.body.token;

      // Get current user
      const meResponse = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${token}`);

      expect(meResponse.status).toBe(200);
      expect(meResponse.body.rg).toBe(testUser.rg);
      expect(meResponse.body.name).toBe(testUser.name);
      expect(meResponse.body.role).toBe(testUser.role);
      expect(meResponse.body).not.toHaveProperty('passwordHash');
    });

    it('should reject request without authentication', async () => {
      const response = await request(app).get('/api/auth/me');

      expect(response.status).toBe(401);
      expect(response.body.error.code).toBe('MISSING_TOKEN');
    });

    it('should reject request with invalid token', async () => {
      const response = await request(app)
        .get('/api/auth/me')
        .set('Authorization', 'Bearer invalid-token');

      expect(response.status).toBe(401);
      expect(response.body.error.code).toBe('INVALID_TOKEN');
    });
  });
});
