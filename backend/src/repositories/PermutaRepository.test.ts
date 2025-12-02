import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { PrismaClient, UserRole, Ala, PermutaStatus, PermutaType } from '@prisma/client';
import { PermutaRepository } from './PermutaRepository';
import { UserRepository } from './UserRepository';
import { NotFoundError } from './errors';

const prisma = new PrismaClient();
const permutaRepository = new PermutaRepository(prisma);
const userRepository = new UserRepository(prisma);

describe('PermutaRepository', () => {
  let testUser1: any;
  let testUser2: any;

  beforeEach(async () => {
    // Create test users
    testUser1 = await userRepository.create({
      rg: 'TESTPERM001',
      cpfEncrypted: 'encrypted_cpf',
      passwordHash: 'hashed_password',
      name: 'Test User 1',
      matricula: 'MATPERM001',
      ala: Ala.ALA_1,
    });

    testUser2 = await userRepository.create({
      rg: 'TESTPERM002',
      cpfEncrypted: 'encrypted_cpf',
      passwordHash: 'hashed_password',
      name: 'Test User 2',
      matricula: 'MATPERM002',
      ala: Ala.ALA_1,
    });
  });

  afterEach(async () => {
    // Clean up test data
    await prisma.permuta.deleteMany({
      where: {
        OR: [
          { requesterId: testUser1.id },
          { requesterId: testUser2.id },
        ],
      },
    });

    await prisma.user.deleteMany({
      where: {
        rg: {
          startsWith: 'TESTPERM',
        },
      },
    });
  });

  describe('create', () => {
    it('should create permuta with substitute', async () => {
      const permutaData = {
        requesterId: testUser1.id,
        substituteId: testUser2.id,
        dateOut: new Date('2025-12-15'),
        dateIn: new Date('2025-12-17'),
      };

      const permuta = await permutaRepository.create(permutaData);

      expect(permuta).toBeDefined();
      expect(permuta.requesterId).toBe(testUser1.id);
      expect(permuta.substituteId).toBe(testUser2.id);
      expect(permuta.status).toBe(PermutaStatus.AGUARDANDO_ASSINATURA_SOLICITANTE);
      expect(permuta.permutaType).toBe(PermutaType.SERVICO_24H);
    });

    it('should create permuta without substitute', async () => {
      const permutaData = {
        requesterId: testUser1.id,
        dateOut: new Date('2025-12-15'),
        dateIn: new Date('2025-12-17'),
      };

      const permuta = await permutaRepository.create(permutaData);

      expect(permuta.substituteId).toBeNull();
      expect(permuta.status).toBe(PermutaStatus.PENDENTE_SUBSTITUTO);
    });

    it('should create expediente permuta', async () => {
      const permutaData = {
        requesterId: testUser1.id,
        dateOut: new Date('2025-12-15'),
        dateIn: new Date('2025-12-17'),
        permutaType: PermutaType.EXPEDIENTE,
      };

      const permuta = await permutaRepository.create(permutaData);

      expect(permuta.permutaType).toBe(PermutaType.EXPEDIENTE);
    });
  });

  describe('findById', () => {
    it('should find permuta by ID', async () => {
      const created = await permutaRepository.create({
        requesterId: testUser1.id,
        dateOut: new Date('2025-12-15'),
        dateIn: new Date('2025-12-17'),
      });

      const found = await permutaRepository.findById(created.id);

      expect(found).toBeDefined();
      expect(found?.id).toBe(created.id);
    });

    it('should return null for non-existent ID', async () => {
      const found = await permutaRepository.findById(999999);
      expect(found).toBeNull();
    });
  });

  describe('findByIdWithRelations', () => {
    it('should find permuta with user relations', async () => {
      const created = await permutaRepository.create({
        requesterId: testUser1.id,
        substituteId: testUser2.id,
        dateOut: new Date('2025-12-15'),
        dateIn: new Date('2025-12-17'),
      });

      const found = await permutaRepository.findByIdWithRelations(created.id);

      expect(found).toBeDefined();
      expect(found?.requester).toBeDefined();
      expect(found?.requester.name).toBe('Test User 1');
      expect(found?.substitute).toBeDefined();
      expect(found?.substitute?.name).toBe('Test User 2');
    });
  });

  describe('findByRequester', () => {
    it('should find all permutas by requester', async () => {
      await permutaRepository.create({
        requesterId: testUser1.id,
        dateOut: new Date('2025-12-15'),
        dateIn: new Date('2025-12-17'),
      });

      await permutaRepository.create({
        requesterId: testUser1.id,
        dateOut: new Date('2025-12-20'),
        dateIn: new Date('2025-12-22'),
      });

      const permutas = await permutaRepository.findByRequester(testUser1.id);

      expect(permutas.length).toBe(2);
      expect(permutas.every(p => p.requesterId === testUser1.id)).toBe(true);
    });
  });

  describe('findBySubstitute', () => {
    it('should find all permutas by substitute', async () => {
      await permutaRepository.create({
        requesterId: testUser1.id,
        substituteId: testUser2.id,
        dateOut: new Date('2025-12-15'),
        dateIn: new Date('2025-12-17'),
      });

      const permutas = await permutaRepository.findBySubstitute(testUser2.id);

      expect(permutas.length).toBeGreaterThanOrEqual(1);
      expect(permutas.every(p => p.substituteId === testUser2.id)).toBe(true);
    });
  });

  describe('findByUser', () => {
    it('should find permutas where user is requester or substitute', async () => {
      await permutaRepository.create({
        requesterId: testUser1.id,
        dateOut: new Date('2025-12-15'),
        dateIn: new Date('2025-12-17'),
      });

      await permutaRepository.create({
        requesterId: testUser2.id,
        substituteId: testUser1.id,
        dateOut: new Date('2025-12-20'),
        dateIn: new Date('2025-12-22'),
      });

      const permutas = await permutaRepository.findByUser(testUser1.id);

      expect(permutas.length).toBe(2);
    });
  });

  describe('findByStatus', () => {
    it('should find permutas by status', async () => {
      await permutaRepository.create({
        requesterId: testUser1.id,
        dateOut: new Date('2025-12-15'),
        dateIn: new Date('2025-12-17'),
      });

      const permutas = await permutaRepository.findByStatus(PermutaStatus.PENDENTE_SUBSTITUTO);

      expect(permutas.length).toBeGreaterThanOrEqual(1);
      expect(permutas.every(p => p.status === PermutaStatus.PENDENTE_SUBSTITUTO)).toBe(true);
    });
  });

  describe('findPending', () => {
    it('should find all pending permutas', async () => {
      await permutaRepository.create({
        requesterId: testUser1.id,
        dateOut: new Date('2025-12-15'),
        dateIn: new Date('2025-12-17'),
      });

      const permutas = await permutaRepository.findPending();

      expect(permutas.length).toBeGreaterThanOrEqual(1);
      expect(permutas.every(p => p.status === PermutaStatus.PENDENTE_SUBSTITUTO)).toBe(true);
    });
  });

  describe('findWithFilters', () => {
    it('should filter by status', async () => {
      await permutaRepository.create({
        requesterId: testUser1.id,
        dateOut: new Date('2025-12-15'),
        dateIn: new Date('2025-12-17'),
      });

      const permutas = await permutaRepository.findWithFilters({
        status: PermutaStatus.PENDENTE_SUBSTITUTO,
      });

      expect(permutas.length).toBeGreaterThanOrEqual(1);
    });

    it('should filter by date range', async () => {
      await permutaRepository.create({
        requesterId: testUser1.id,
        dateOut: new Date('2025-12-15'),
        dateIn: new Date('2025-12-17'),
      });

      const permutas = await permutaRepository.findWithFilters({
        dateRange: {
          start: new Date('2025-12-01'),
          end: new Date('2025-12-31'),
        },
      });

      expect(permutas.length).toBeGreaterThanOrEqual(1);
    });

    it('should filter by year and month', async () => {
      await permutaRepository.create({
        requesterId: testUser1.id,
        dateOut: new Date('2025-12-15'),
        dateIn: new Date('2025-12-17'),
      });

      const permutas = await permutaRepository.findWithFilters({
        year: 2025,
        month: 12,
      });

      expect(permutas.length).toBeGreaterThanOrEqual(1);
    });
  });

  describe('update', () => {
    it('should update permuta', async () => {
      const created = await permutaRepository.create({
        requesterId: testUser1.id,
        dateOut: new Date('2025-12-15'),
        dateIn: new Date('2025-12-17'),
      });

      const updated = await permutaRepository.update(created.id, {
        substituteId: testUser2.id,
        status: PermutaStatus.AGUARDANDO_ASSINATURA_SUBSTITUTO,
      });

      expect(updated.substituteId).toBe(testUser2.id);
      expect(updated.status).toBe(PermutaStatus.AGUARDANDO_ASSINATURA_SUBSTITUTO);
    });

    it('should throw NotFoundError for non-existent permuta', async () => {
      await expect(
        permutaRepository.update(999999, { status: PermutaStatus.HOMOLOGADO })
      ).rejects.toThrow(NotFoundError);
    });
  });

  describe('delete', () => {
    it('should delete permuta', async () => {
      const created = await permutaRepository.create({
        requesterId: testUser1.id,
        dateOut: new Date('2025-12-15'),
        dateIn: new Date('2025-12-17'),
      });

      await permutaRepository.delete(created.id);

      const found = await permutaRepository.findById(created.id);
      expect(found).toBeNull();
    });

    it('should throw NotFoundError for non-existent permuta', async () => {
      await expect(permutaRepository.delete(999999)).rejects.toThrow(NotFoundError);
    });
  });

  describe('countByStatus', () => {
    it('should count permutas by status', async () => {
      await permutaRepository.create({
        requesterId: testUser1.id,
        dateOut: new Date('2025-12-15'),
        dateIn: new Date('2025-12-17'),
      });

      const count = await permutaRepository.countByStatus(PermutaStatus.PENDENTE_SUBSTITUTO);

      expect(count).toBeGreaterThanOrEqual(1);
    });
  });
});
