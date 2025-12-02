import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { PrismaClient, UserRole, Ala } from '@prisma/client';
import { UserRepository } from './UserRepository';
import { NotFoundError, DuplicateError } from './errors';

const prisma = new PrismaClient();
const userRepository = new UserRepository(prisma);

describe('UserRepository', () => {
  // Clean up test data after each test
  afterEach(async () => {
    await prisma.user.deleteMany({
      where: {
        rg: {
          startsWith: 'TEST',
        },
      },
    });
  });

  describe('create', () => {
    it('should create a new user', async () => {
      const userData = {
        rg: 'TEST001',
        cpfEncrypted: 'encrypted_cpf_123',
        passwordHash: 'hashed_password',
        name: 'Test User',
        matricula: 'MAT001',
        ala: Ala.ALA_1,
      };

      const user = await userRepository.create(userData);

      expect(user).toBeDefined();
      expect(user.rg).toBe(userData.rg);
      expect(user.name).toBe(userData.name);
      expect(user.role).toBe(UserRole.USER);
      expect(user.ala).toBe(Ala.ALA_1);
    });

    it('should create user with specified role', async () => {
      const userData = {
        rg: 'TEST002',
        cpfEncrypted: 'encrypted_cpf_456',
        passwordHash: 'hashed_password',
        name: 'Admin User',
        matricula: 'MAT002',
        role: UserRole.ADMIN,
        ala: Ala.ALA_2,
      };

      const user = await userRepository.create(userData);

      expect(user.role).toBe(UserRole.ADMIN);
    });

    it('should throw DuplicateError for duplicate RG', async () => {
      const userData = {
        rg: 'TEST003',
        cpfEncrypted: 'encrypted_cpf_789',
        passwordHash: 'hashed_password',
        name: 'Test User',
        matricula: 'MAT003',
        ala: Ala.ALA_1,
      };

      await userRepository.create(userData);

      await expect(
        userRepository.create({ ...userData, matricula: 'MAT004' })
      ).rejects.toThrow(DuplicateError);
    });

    it('should throw DuplicateError for duplicate matricula', async () => {
      const userData = {
        rg: 'TEST004',
        cpfEncrypted: 'encrypted_cpf_abc',
        passwordHash: 'hashed_password',
        name: 'Test User',
        matricula: 'MAT005',
        ala: Ala.ALA_1,
      };

      await userRepository.create(userData);

      await expect(
        userRepository.create({ ...userData, rg: 'TEST005' })
      ).rejects.toThrow(DuplicateError);
    });
  });

  describe('findById', () => {
    it('should find user by ID', async () => {
      const created = await userRepository.create({
        rg: 'TEST006',
        cpfEncrypted: 'encrypted_cpf',
        passwordHash: 'hashed_password',
        name: 'Test User',
        matricula: 'MAT006',
        ala: Ala.ALA_1,
      });

      const found = await userRepository.findById(created.id);

      expect(found).toBeDefined();
      expect(found?.id).toBe(created.id);
      expect(found?.rg).toBe(created.rg);
    });

    it('should return null for non-existent ID', async () => {
      const found = await userRepository.findById(999999);
      expect(found).toBeNull();
    });
  });

  describe('findByRG', () => {
    it('should find user by RG', async () => {
      const created = await userRepository.create({
        rg: 'TEST007',
        cpfEncrypted: 'encrypted_cpf',
        passwordHash: 'hashed_password',
        name: 'Test User',
        matricula: 'MAT007',
        ala: Ala.ALA_1,
      });

      const found = await userRepository.findByRG('TEST007');

      expect(found).toBeDefined();
      expect(found?.id).toBe(created.id);
    });

    it('should return null for non-existent RG', async () => {
      const found = await userRepository.findByRG('NONEXISTENT');
      expect(found).toBeNull();
    });
  });

  describe('findByMatricula', () => {
    it('should find user by matricula', async () => {
      const created = await userRepository.create({
        rg: 'TEST008',
        cpfEncrypted: 'encrypted_cpf',
        passwordHash: 'hashed_password',
        name: 'Test User',
        matricula: 'MAT008',
        ala: Ala.ALA_1,
      });

      const found = await userRepository.findByMatricula('MAT008');

      expect(found).toBeDefined();
      expect(found?.id).toBe(created.id);
    });
  });

  describe('findByAla', () => {
    it('should find all users in an ala', async () => {
      await userRepository.create({
        rg: 'TEST009',
        cpfEncrypted: 'encrypted_cpf',
        passwordHash: 'hashed_password',
        name: 'User 1',
        matricula: 'MAT009',
        ala: Ala.ALA_1,
      });

      await userRepository.create({
        rg: 'TEST010',
        cpfEncrypted: 'encrypted_cpf',
        passwordHash: 'hashed_password',
        name: 'User 2',
        matricula: 'MAT010',
        ala: Ala.ALA_1,
      });

      await userRepository.create({
        rg: 'TEST011',
        cpfEncrypted: 'encrypted_cpf',
        passwordHash: 'hashed_password',
        name: 'User 3',
        matricula: 'MAT011',
        ala: Ala.ALA_2,
      });

      const ala1Users = await userRepository.findByAla(Ala.ALA_1);

      expect(ala1Users.length).toBeGreaterThanOrEqual(2);
      expect(ala1Users.every(u => u.ala === Ala.ALA_1)).toBe(true);
    });
  });

  describe('findByRole', () => {
    it('should find all users with a specific role', async () => {
      await userRepository.create({
        rg: 'TEST012',
        cpfEncrypted: 'encrypted_cpf',
        passwordHash: 'hashed_password',
        name: 'Admin 1',
        matricula: 'MAT012',
        role: UserRole.ADMIN,
        ala: Ala.ALA_1,
      });

      await userRepository.create({
        rg: 'TEST013',
        cpfEncrypted: 'encrypted_cpf',
        passwordHash: 'hashed_password',
        name: 'User 1',
        matricula: 'MAT013',
        ala: Ala.ALA_1,
      });

      const admins = await userRepository.findByRole(UserRole.ADMIN);

      expect(admins.length).toBeGreaterThanOrEqual(1);
      expect(admins.every(u => u.role === UserRole.ADMIN)).toBe(true);
    });
  });

  describe('update', () => {
    it('should update user data', async () => {
      const created = await userRepository.create({
        rg: 'TEST014',
        cpfEncrypted: 'encrypted_cpf',
        passwordHash: 'hashed_password',
        name: 'Original Name',
        matricula: 'MAT014',
        ala: Ala.ALA_1,
      });

      const updated = await userRepository.update(created.id, {
        name: 'Updated Name',
        role: UserRole.ADMIN,
      });

      expect(updated.name).toBe('Updated Name');
      expect(updated.role).toBe(UserRole.ADMIN);
    });

    it('should throw NotFoundError for non-existent user', async () => {
      await expect(
        userRepository.update(999999, { name: 'Test' })
      ).rejects.toThrow(NotFoundError);
    });
  });

  describe('delete', () => {
    it('should delete user', async () => {
      const created = await userRepository.create({
        rg: 'TEST015',
        cpfEncrypted: 'encrypted_cpf',
        passwordHash: 'hashed_password',
        name: 'Test User',
        matricula: 'MAT015',
        ala: Ala.ALA_1,
      });

      await userRepository.delete(created.id);

      const found = await userRepository.findById(created.id);
      expect(found).toBeNull();
    });

    it('should throw NotFoundError for non-existent user', async () => {
      await expect(userRepository.delete(999999)).rejects.toThrow(NotFoundError);
    });
  });

  describe('incrementFailedLoginAttempts', () => {
    it('should increment failed login attempts', async () => {
      const created = await userRepository.create({
        rg: 'TEST016',
        cpfEncrypted: 'encrypted_cpf',
        passwordHash: 'hashed_password',
        name: 'Test User',
        matricula: 'MAT016',
        ala: Ala.ALA_1,
      });

      const updated = await userRepository.incrementFailedLoginAttempts(created.id);

      expect(updated.failedLoginAttempts).toBe(1);

      const updated2 = await userRepository.incrementFailedLoginAttempts(created.id);
      expect(updated2.failedLoginAttempts).toBe(2);
    });
  });

  describe('resetFailedLoginAttempts', () => {
    it('should reset failed login attempts to zero', async () => {
      const created = await userRepository.create({
        rg: 'TEST017',
        cpfEncrypted: 'encrypted_cpf',
        passwordHash: 'hashed_password',
        name: 'Test User',
        matricula: 'MAT017',
        ala: Ala.ALA_1,
      });

      await userRepository.incrementFailedLoginAttempts(created.id);
      await userRepository.incrementFailedLoginAttempts(created.id);

      const reset = await userRepository.resetFailedLoginAttempts(created.id);

      expect(reset.failedLoginAttempts).toBe(0);
    });
  });

  describe('lockAccount', () => {
    it('should lock user account', async () => {
      const created = await userRepository.create({
        rg: 'TEST018',
        cpfEncrypted: 'encrypted_cpf',
        passwordHash: 'hashed_password',
        name: 'Test User',
        matricula: 'MAT018',
        ala: Ala.ALA_1,
      });

      const lockUntil = new Date(Date.now() + 15 * 60 * 1000);
      const locked = await userRepository.lockAccount(created.id, lockUntil);

      expect(locked.isLocked).toBe(true);
      expect(locked.lockedUntil).toBeDefined();
    });
  });

  describe('unlockAccount', () => {
    it('should unlock user account and reset failed attempts', async () => {
      const created = await userRepository.create({
        rg: 'TEST019',
        cpfEncrypted: 'encrypted_cpf',
        passwordHash: 'hashed_password',
        name: 'Test User',
        matricula: 'MAT019',
        ala: Ala.ALA_1,
      });

      const lockUntil = new Date(Date.now() + 15 * 60 * 1000);
      await userRepository.lockAccount(created.id, lockUntil);

      const unlocked = await userRepository.unlockAccount(created.id);

      expect(unlocked.isLocked).toBe(false);
      expect(unlocked.lockedUntil).toBeNull();
      expect(unlocked.failedLoginAttempts).toBe(0);
    });
  });
});
