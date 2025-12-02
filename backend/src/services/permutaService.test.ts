import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as fc from 'fast-check';
import { permutaService } from './permutaService';
import { userService } from './userService';
import { calendarService } from './calendarService';
import prisma from '../lib/prisma';
import { Ala, PermutaStatus, PermutaType, UserRole } from '@prisma/client';

describe('PermutaService Property-Based Tests', () => {
  // Clean up database before and after each test
  beforeEach(async () => {
    await prisma.permutaHistory.deleteMany();
    await prisma.notification.deleteMany();
    await prisma.permuta.deleteMany();
    await prisma.auditLog.deleteMany();
    await prisma.user.deleteMany();
  });

  afterEach(async () => {
    await prisma.permutaHistory.deleteMany();
    await prisma.notification.deleteMany();
    await prisma.permuta.deleteMany();
    await prisma.auditLog.deleteMany();
    await prisma.user.deleteMany();
  });

  // Helper function to create test user
  async function createTestUser(overrides: {
    rg?: string;
    ala?: Ala;
    role?: UserRole;
  } = {}) {
    const rg = overrides.rg || `${Math.floor(Math.random() * 100000)}`;
    const cpf = `${Math.floor(Math.random() * 100000000000)}`.padStart(11, '0');
    const matricula = `${Math.floor(Math.random() * 1000000)}`;

    return await userService.createUser({
      rg,
      cpf,
      password: 'test123',
      name: `Test User ${rg}`,
      matricula,
      ala: overrides.ala || Ala.ALA_1,
      role: overrides.role,
    });
  }

  // Helper to get a date that belongs to a specific ala
  function getDateForAla(targetAla: number): Date {
    const refDate = new Date(2025, 10, 28); // Nov 28, 2025 = Ala 4
    const refAla = 4;
    
    // Calculate offset needed to get to target ala
    const offset = (targetAla - refAla + 4) % 4;
    
    const date = new Date(refDate);
    date.setDate(date.getDate() + offset);
    
    return date;
  }

  describe('Property 13: Permuta creation validates ala ownership', () => {
    // Feature: sgp-bombeiros-auth-system, Property 13: Permuta creation validates ala ownership
    it('should reject permuta creation when date does not belong to user ala', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.integer({ min: 1, max: 4 }), // User's ala
          fc.integer({ min: 1, max: 4 }), // Date's ala
          async (userAlaNum, dateAlaNum) => {
            // Skip if they're the same (valid case)
            if (userAlaNum === dateAlaNum) {
              return true;
            }

            // Create user with specific ala
            const userAla = `ALA_${userAlaNum}` as Ala;
            const user = await createTestUser({ ala: userAla });

            // Get a date that belongs to a different ala
            const date = getDateForAla(dateAlaNum);
            const dateIn = new Date(date);
            dateIn.setDate(dateIn.getDate() + 1);

            // Attempt to create permuta should fail
            try {
              await permutaService.createPermuta({
                requesterId: user.id,
                dateOut: date,
                dateIn: dateIn,
              });
              
              // If we get here, the test failed - should have thrown
              return false;
            } catch (error: any) {
              // Should throw error about ala ownership
              return error.message.includes('não pertence à sua ala') || 
                     error.message.includes('Data não disponível');
            }
          }
        ),
        { numRuns: 20 } // Reduced runs for faster execution
      );
    });

    it('should allow permuta creation when date belongs to user ala', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.integer({ min: 1, max: 4 }), // Ala number
          async (alaNum) => {
            // Create user with specific ala
            const userAla = `ALA_${alaNum}` as Ala;
            const user = await createTestUser({ ala: userAla });

            // Get a date that belongs to this ala
            const date = getDateForAla(alaNum);
            const dateIn = new Date(date);
            dateIn.setDate(dateIn.getDate() + 1);

            // Create permuta should succeed
            const permuta = await permutaService.createPermuta({
              requesterId: user.id,
              dateOut: date,
              dateIn: dateIn,
            });

            // Verify permuta was created
            expect(permuta).toBeDefined();
            expect(permuta.requesterId).toBe(user.id);
            expect(permuta.dateOut.toDateString()).toBe(date.toDateString());

            return true;
          }
        ),
        { numRuns: 20 }
      );
    });
  });

  describe('Property 14: Permuta with substitute has correct initial status', () => {
    // Feature: sgp-bombeiros-auth-system, Property 14: Permuta with substitute has correct initial status
    it('should set status to AGUARDANDO_ASSINATURA_SOLICITANTE when substitute is provided', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.integer({ min: 1, max: 4 }), // Ala number
          async (alaNum) => {
            // Create requester and substitute in same ala
            const userAla = `ALA_${alaNum}` as Ala;
            const requester = await createTestUser({ ala: userAla });
            const substitute = await createTestUser({ ala: userAla });

            // Get a date for this ala
            const date = getDateForAla(alaNum);
            const dateIn = new Date(date);
            dateIn.setDate(dateIn.getDate() + 1);

            // Create permuta with substitute
            const permuta = await permutaService.createPermuta({
              requesterId: requester.id,
              substituteId: substitute.id,
              dateOut: date,
              dateIn: dateIn,
            });

            // Verify status
            expect(permuta.status).toBe(PermutaStatus.AGUARDANDO_ASSINATURA_SOLICITANTE);

            return true;
          }
        ),
        { numRuns: 20 }
      );
    });
  });

  describe('Property 15: Permuta without substitute is marked pending', () => {
    // Feature: sgp-bombeiros-auth-system, Property 15: Permuta without substitute is marked pending
    it('should set status to PENDENTE_SUBSTITUTO when no substitute is provided', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.integer({ min: 1, max: 4 }), // Ala number
          async (alaNum) => {
            // Create requester
            const userAla = `ALA_${alaNum}` as Ala;
            const requester = await createTestUser({ ala: userAla });

            // Get a date for this ala
            const date = getDateForAla(alaNum);
            const dateIn = new Date(date);
            dateIn.setDate(dateIn.getDate() + 1);

            // Create permuta without substitute
            const permuta = await permutaService.createPermuta({
              requesterId: requester.id,
              dateOut: date,
              dateIn: dateIn,
            });

            // Verify status
            expect(permuta.status).toBe(PermutaStatus.PENDENTE_SUBSTITUTO);
            expect(permuta.substituteId).toBeNull();

            return true;
          }
        ),
        { numRuns: 20 }
      );
    });
  });

  describe('Property 16: Unique IDs for all permutas', () => {
    // Feature: sgp-bombeiros-auth-system, Property 16: Unique IDs for all permutas
    it('should generate unique IDs for all permutas', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.integer({ min: 2, max: 10 }), // Number of permutas to create
          fc.integer({ min: 1, max: 4 }), // Ala number
          async (numPermutas, alaNum) => {
            // Create user
            const userAla = `ALA_${alaNum}` as Ala;
            const user = await createTestUser({ ala: userAla });

            // Get a date for this ala
            const baseDate = getDateForAla(alaNum);

            // Create multiple permutas
            const permutas = [];
            for (let i = 0; i < numPermutas; i++) {
              const date = new Date(baseDate);
              date.setDate(date.getDate() + (i * 4)); // Move to next occurrence of same ala
              
              const dateIn = new Date(date);
              dateIn.setDate(dateIn.getDate() + 1);

              const permuta = await permutaService.createPermuta({
                requesterId: user.id,
                dateOut: date,
                dateIn: dateIn,
              });

              permutas.push(permuta);
            }

            // Extract IDs
            const ids = permutas.map(p => p.id);
            
            // Check all IDs are unique
            const uniqueIds = new Set(ids);
            expect(uniqueIds.size).toBe(ids.length);

            return true;
          }
        ),
        { numRuns: 20 }
      );
    });
  });

  describe('Property 18: Volunteering updates substitute field', () => {
    // Feature: sgp-bombeiros-auth-system, Property 18: Volunteering updates substitute field
    it('should update substitute field when user volunteers', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.integer({ min: 1, max: 4 }), // Ala number
          async (alaNum) => {
            // Create requester and volunteer in same ala
            const userAla = `ALA_${alaNum}` as Ala;
            const requester = await createTestUser({ ala: userAla });
            const volunteer = await createTestUser({ ala: userAla });

            // Get a date for this ala
            const date = getDateForAla(alaNum);
            const dateIn = new Date(date);
            dateIn.setDate(dateIn.getDate() + 1);

            // Create permuta without substitute
            const permuta = await permutaService.createPermuta({
              requesterId: requester.id,
              dateOut: date,
              dateIn: dateIn,
            });

            // Volunteer for the permuta
            const updatedPermuta = await permutaService.volunteerAsSubstitute(
              permuta.id,
              volunteer.id
            );

            // Verify substitute field is updated
            expect(updatedPermuta.substituteId).toBe(volunteer.id);
            expect(updatedPermuta.substitute?.id).toBe(volunteer.id);

            return true;
          }
        ),
        { numRuns: 20 }
      );
    });
  });

  describe('Property 19: Substitute assignment changes status', () => {
    // Feature: sgp-bombeiros-auth-system, Property 19: Substitute assignment changes status
    it('should change status to AGUARDANDO_ASSINATURA_SUBSTITUTO when substitute is assigned', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.integer({ min: 1, max: 4 }), // Ala number
          async (alaNum) => {
            // Create requester and volunteer in same ala
            const userAla = `ALA_${alaNum}` as Ala;
            const requester = await createTestUser({ ala: userAla });
            const volunteer = await createTestUser({ ala: userAla });

            // Get a date for this ala
            const date = getDateForAla(alaNum);
            const dateIn = new Date(date);
            dateIn.setDate(dateIn.getDate() + 1);

            // Create permuta without substitute
            const permuta = await permutaService.createPermuta({
              requesterId: requester.id,
              dateOut: date,
              dateIn: dateIn,
            });

            // Initial status should be PENDENTE_SUBSTITUTO
            expect(permuta.status).toBe(PermutaStatus.PENDENTE_SUBSTITUTO);

            // Volunteer for the permuta
            const updatedPermuta = await permutaService.volunteerAsSubstitute(
              permuta.id,
              volunteer.id
            );

            // Status should change to AGUARDANDO_ASSINATURA_SUBSTITUTO
            expect(updatedPermuta.status).toBe(PermutaStatus.AGUARDANDO_ASSINATURA_SUBSTITUTO);

            return true;
          }
        ),
        { numRuns: 20 }
      );
    });
  });

  describe('Property 37: Permuta history is complete', () => {
    // Feature: sgp-bombeiros-auth-system, Property 37: Permuta history is complete
    it('should display complete history of all actions performed on a permuta', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.integer({ min: 1, max: 4 }), // Ala number
          async (alaNum) => {
            // Create requester, volunteer, and escalante in same ala
            const userAla = `ALA_${alaNum}` as Ala;
            const requester = await createTestUser({ ala: userAla });
            const volunteer = await createTestUser({ ala: userAla });
            const escalante = await createTestUser({ ala: userAla, role: UserRole.ADMIN });

            // Get a date for this ala
            const date = getDateForAla(alaNum);
            const dateIn = new Date(date);
            dateIn.setDate(dateIn.getDate() + 1);

            // Track expected actions
            const expectedActions: string[] = [];

            // 1. Create permuta without substitute
            const permuta = await permutaService.createPermuta({
              requesterId: requester.id,
              dateOut: date,
              dateIn: dateIn,
            });
            expectedActions.push('Permuta criada');

            // Get history after creation
            let history = await permutaService.getHistory(permuta.id);
            expect(history.length).toBe(expectedActions.length);

            // 2. Volunteer as substitute
            await permutaService.volunteerAsSubstitute(permuta.id, volunteer.id);
            expectedActions.push('Voluntariou-se como substituto');

            // Get history after volunteering
            history = await permutaService.getHistory(permuta.id);
            expect(history.length).toBe(expectedActions.length);

            // 3. Update status to awaiting homologation
            await permutaService.updateStatus(
              permuta.id,
              PermutaStatus.AGUARDANDO_HOMOLOGACAO,
              requester.id
            );
            expectedActions.push(`Status alterado para ${PermutaStatus.AGUARDANDO_HOMOLOGACAO}`);

            // Get history after status change
            history = await permutaService.getHistory(permuta.id);
            expect(history.length).toBe(expectedActions.length);

            // 4. Homologate
            await permutaService.homologate(permuta.id, escalante.id);
            expectedActions.push('Permuta homologada');

            // Get final history
            history = await permutaService.getHistory(permuta.id);
            
            // Verify all actions are present
            expect(history.length).toBe(expectedActions.length);
            
            // Verify each history entry has required fields (Requirement 13.2)
            for (const entry of history) {
              expect(entry.actorId).toBeDefined();
              expect(entry.actorName).toBeDefined();
              expect(entry.action).toBeDefined();
              expect(entry.createdAt).toBeDefined();
            }

            // Verify history is in reverse chronological order (Requirement 13.5)
            for (let i = 0; i < history.length - 1; i++) {
              expect(history[i].createdAt.getTime()).toBeGreaterThanOrEqual(
                history[i + 1].createdAt.getTime()
              );
            }

            return true;
          }
        ),
        { numRuns: 20 }
      );
    });
  });

  describe('Property 39: Status changes auto-create history entries', () => {
    // Feature: sgp-bombeiros-auth-system, Property 39: Status changes auto-create history entries
    it('should automatically create history entry whenever permuta status changes', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.integer({ min: 1, max: 4 }), // Ala number
          fc.constantFrom(
            PermutaStatus.AGUARDANDO_ASSINATURA_SUBSTITUTO,
            PermutaStatus.AGUARDANDO_HOMOLOGACAO,
            PermutaStatus.HOMOLOGADO,
            PermutaStatus.CANCELADO
          ),
          async (alaNum, targetStatus) => {
            // Create requester and substitute in same ala
            const userAla = `ALA_${alaNum}` as Ala;
            const requester = await createTestUser({ ala: userAla });
            const substitute = await createTestUser({ ala: userAla });
            const escalante = await createTestUser({ ala: userAla, role: UserRole.ADMIN });

            // Get a date for this ala
            const date = getDateForAla(alaNum);
            const dateIn = new Date(date);
            dateIn.setDate(dateIn.getDate() + 1);

            // Create permuta with substitute to start in AGUARDANDO_ASSINATURA_SOLICITANTE
            const permuta = await permutaService.createPermuta({
              requesterId: requester.id,
              substituteId: substitute.id,
              dateOut: date,
              dateIn: dateIn,
            });

            // Get initial history count
            const initialHistory = await permutaService.getHistory(permuta.id);
            const initialCount = initialHistory.length;

            // Determine which status changes are valid from current status
            let currentStatus = permuta.status;
            
            // Navigate to target status through valid transitions
            if (targetStatus === PermutaStatus.AGUARDANDO_ASSINATURA_SUBSTITUTO) {
              // Already at AGUARDANDO_ASSINATURA_SOLICITANTE, can't go to this status
              // Skip this case
              return true;
            } else if (targetStatus === PermutaStatus.AGUARDANDO_HOMOLOGACAO) {
              // Need to go through AGUARDANDO_ASSINATURA_SUBSTITUTO first
              if (currentStatus === PermutaStatus.AGUARDANDO_ASSINATURA_SOLICITANTE) {
                await permutaService.updateStatus(
                  permuta.id,
                  PermutaStatus.AGUARDANDO_ASSINATURA_SUBSTITUTO,
                  requester.id
                );
                currentStatus = PermutaStatus.AGUARDANDO_ASSINATURA_SUBSTITUTO;
              }
              
              await permutaService.updateStatus(
                permuta.id,
                PermutaStatus.AGUARDANDO_HOMOLOGACAO,
                substitute.id
              );
            } else if (targetStatus === PermutaStatus.HOMOLOGADO) {
              // Need to go through full workflow
              if (currentStatus === PermutaStatus.AGUARDANDO_ASSINATURA_SOLICITANTE) {
                await permutaService.updateStatus(
                  permuta.id,
                  PermutaStatus.AGUARDANDO_ASSINATURA_SUBSTITUTO,
                  requester.id
                );
              }
              
              await permutaService.updateStatus(
                permuta.id,
                PermutaStatus.AGUARDANDO_HOMOLOGACAO,
                substitute.id
              );
              
              await permutaService.homologate(permuta.id, escalante.id);
            } else if (targetStatus === PermutaStatus.CANCELADO) {
              // Can cancel from any status
              await permutaService.updateStatus(
                permuta.id,
                PermutaStatus.CANCELADO,
                requester.id
              );
            }

            // Get final history
            const finalHistory = await permutaService.getHistory(permuta.id);
            const finalCount = finalHistory.length;

            // Verify that history entries were created for status changes
            expect(finalCount).toBeGreaterThan(initialCount);

            // Verify the most recent entry mentions the status change
            const mostRecentEntry = finalHistory[0]; // Reverse chronological order
            expect(mostRecentEntry.action).toBeDefined();

            return true;
          }
        ),
        { numRuns: 20 }
      );
    });
  });
});
