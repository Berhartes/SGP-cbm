import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as fc from 'fast-check';
import { CalendarService } from './calendarService';
import prisma from '../lib/prisma';
import { Ala, UserRole } from '@prisma/client';

describe('CalendarService', () => {
  let calendarService: CalendarService;

  beforeEach(() => {
    calendarService = new CalendarService();
  });

  afterEach(async () => {
    // Clean up test data (only if database is available)
    try {
      await prisma.expedienteService.deleteMany({});
      await prisma.monthStatus.deleteMany({});
      await prisma.expedienteConfig.deleteMany({});
      await prisma.auditLog.deleteMany({});
    } catch (error) {
      // Database not available, skip cleanup
    }
  });

  describe('Property 40: Ala calculation is deterministic', () => {
    // Feature: sgp-bombeiros-auth-system, Property 40: Ala calculation is deterministic
    it('should always return the same ala for the same date', () => {
      fc.assert(
        fc.property(
          fc.date({ min: new Date(2020, 0, 1), max: new Date(2030, 11, 31) }),
          (date) => {
            const ala1 = calendarService.calculateAlaForDate(date);
            const ala2 = calendarService.calculateAlaForDate(date);

            // Should be deterministic
            expect(ala1).toBe(ala2);
            
            // Should be a valid ala number (1-4)
            expect(ala1).toBeGreaterThanOrEqual(1);
            expect(ala1).toBeLessThanOrEqual(4);
            expect(Number.isInteger(ala1)).toBe(true);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should calculate correct ala for reference date', () => {
      // Reference date: November 28, 2025 should be Ala 4
      const refDate = new Date(2025, 10, 28); // Month is 0-indexed
      const ala = calendarService.calculateAlaForDate(refDate);
      expect(ala).toBe(4);
    });

    it('should handle dates before reference date', () => {
      // 4 days before reference (Nov 24, 2025) should be Ala 4 (full cycle back)
      const pastDate = new Date(2025, 10, 24);
      const ala = calendarService.calculateAlaForDate(pastDate);
      expect(ala).toBe(4);

      // 1 day before reference (Nov 27, 2025) should be Ala 3
      const oneDayBefore = new Date(2025, 10, 27);
      const ala2 = calendarService.calculateAlaForDate(oneDayBefore);
      expect(ala2).toBe(3);
    });

    it('should handle dates after reference date', () => {
      // 1 day after reference (Nov 29, 2025) should be Ala 1
      const nextDay = new Date(2025, 10, 29);
      const ala = calendarService.calculateAlaForDate(nextDay);
      expect(ala).toBe(1);

      // 4 days after reference (Dec 2, 2025) should be Ala 4 (full cycle)
      const fourDaysAfter = new Date(2025, 11, 2);
      const ala2 = calendarService.calculateAlaForDate(fourDaysAfter);
      expect(ala2).toBe(4);
    });

    it('should follow 4-day cycle pattern', () => {
      const startDate = new Date(2025, 10, 28); // Reference date (Ala 4)
      const alas: number[] = [];

      for (let i = 0; i < 8; i++) {
        const date = new Date(startDate);
        date.setDate(startDate.getDate() + i);
        alas.push(calendarService.calculateAlaForDate(date));
      }

      // Should cycle through: 4, 1, 2, 3, 4, 1, 2, 3
      expect(alas).toEqual([4, 1, 2, 3, 4, 1, 2, 3]);
    });

    it('should handle year transitions correctly', () => {
      // Test transition from 2025 to 2026
      const dec31_2025 = new Date(2025, 11, 31);
      const jan1_2026 = new Date(2026, 0, 1);
      
      const ala1 = calendarService.calculateAlaForDate(dec31_2025);
      const ala2 = calendarService.calculateAlaForDate(jan1_2026);
      
      // Should follow the cycle pattern across year boundary
      // The difference should be consistent with 1-day difference
      const expectedAla2 = (ala1 % 4) + 1;
      expect(ala2).toBe(expectedAla2);
    });

    it('should handle very far future dates', () => {
      // Test a date 10 years in the future
      const futureDate = new Date(2035, 5, 15);
      const ala = calendarService.calculateAlaForDate(futureDate);
      
      // Should still return a valid ala
      expect(ala).toBeGreaterThanOrEqual(1);
      expect(ala).toBeLessThanOrEqual(4);
      expect(Number.isInteger(ala)).toBe(true);
    });

    it('should handle very far past dates', () => {
      // Test a date 10 years in the past
      const pastDate = new Date(2015, 2, 10);
      const ala = calendarService.calculateAlaForDate(pastDate);
      
      // Should still return a valid ala
      expect(ala).toBeGreaterThanOrEqual(1);
      expect(ala).toBeLessThanOrEqual(4);
      expect(Number.isInteger(ala)).toBe(true);
    });
  });

  describe('Month Status Management', () => {
    it('should return open status for non-existent month', async () => {
      const status = await calendarService.getMonthStatus(2025, 12);
      expect(status.status).toBe('open');
      expect(status.year).toBe(2025);
      expect(status.month).toBe(12);
    });

    it('should set and retrieve month status', async () => {
      // Create a test user to act as escalante
      const user = await prisma.user.create({
        data: {
          rg: '12345',
          cpfEncrypted: '12345678901',
          passwordHash: 'hash',
          name: 'Test Escalante',
          matricula: '123456',
          role: UserRole.ADMIN,
          ala: Ala.ALA_1,
        },
      });

      // Lock the month
      const locked = await calendarService.setMonthStatus(2025, 12, 'locked', user.id);
      expect(locked.status).toBe('locked');
      expect(locked.lockedBy).toBe(user.id);
      expect(locked.lockedAt).toBeDefined();

      // Retrieve and verify
      const retrieved = await calendarService.getMonthStatus(2025, 12);
      expect(retrieved.status).toBe('locked');
      expect(retrieved.lockedBy).toBe(user.id);

      // Unlock the month
      const unlocked = await calendarService.setMonthStatus(2025, 12, 'open', user.id);
      expect(unlocked.status).toBe('open');
      expect(unlocked.lockedBy).toBeUndefined();

      // Clean up
      await prisma.user.delete({ where: { id: user.id } });
    });
  });

  describe('Date Availability for Users', () => {
    it('should validate ala ownership for regular users', async () => {
      // Create a user in Ala 1
      const user = await prisma.user.create({
        data: {
          rg: '11111',
          cpfEncrypted: '11111111111',
          passwordHash: 'hash',
          name: 'Test User Ala 1',
          matricula: '111111',
          role: UserRole.USER,
          ala: Ala.ALA_1,
        },
      });

      // Find a date that belongs to Ala 1
      let ala1Date: Date | null = null;
      const startDate = new Date(2025, 11, 1);
      
      for (let i = 0; i < 10; i++) {
        const testDate = new Date(startDate);
        testDate.setDate(startDate.getDate() + i);
        if (calendarService.calculateAlaForDate(testDate) === 1) {
          ala1Date = testDate;
          break;
        }
      }

      expect(ala1Date).not.toBeNull();

      // Should be available for user in Ala 1
      const result1 = await calendarService.isDateAvailableForUser(
        ala1Date!,
        user.id,
        user.role
      );
      expect(result1.available).toBe(true);

      // Find a date that belongs to Ala 2
      let ala2Date: Date | null = null;
      
      for (let i = 0; i < 10; i++) {
        const testDate = new Date(startDate);
        testDate.setDate(startDate.getDate() + i);
        if (calendarService.calculateAlaForDate(testDate) === 2) {
          ala2Date = testDate;
          break;
        }
      }

      expect(ala2Date).not.toBeNull();

      // Should NOT be available for user in Ala 1
      const result2 = await calendarService.isDateAvailableForUser(
        ala2Date!,
        user.id,
        user.role
      );
      expect(result2.available).toBe(false);
      expect(result2.reason).toContain('não pertence à sua ala');

      // Clean up
      await prisma.user.delete({ where: { id: user.id } });
    });

    it('should respect month lock status for regular users', async () => {
      // Create a regular user
      const user = await prisma.user.create({
        data: {
          rg: '22222',
          cpfEncrypted: '22222222222',
          passwordHash: 'hash',
          name: 'Test User',
          matricula: '222222',
          role: UserRole.USER,
          ala: Ala.ALA_1,
        },
      });

      // Create an escalante
      const escalante = await prisma.user.create({
        data: {
          rg: '99999',
          cpfEncrypted: '99999999999',
          passwordHash: 'hash',
          name: 'Test Escalante',
          matricula: '999999',
          role: UserRole.ADMIN,
          ala: Ala.ALA_1,
        },
      });

      // Find a date in Ala 1
      let ala1Date: Date | null = null;
      const startDate = new Date(2025, 11, 1);
      
      for (let i = 0; i < 10; i++) {
        const testDate = new Date(startDate);
        testDate.setDate(startDate.getDate() + i);
        if (calendarService.calculateAlaForDate(testDate) === 1) {
          ala1Date = testDate;
          break;
        }
      }

      expect(ala1Date).not.toBeNull();

      // Lock the month
      await calendarService.setMonthStatus(
        ala1Date!.getFullYear(),
        ala1Date!.getMonth() + 1,
        'locked',
        escalante.id
      );

      // Should NOT be available for regular user
      const result = await calendarService.isDateAvailableForUser(
        ala1Date!,
        user.id,
        user.role
      );
      expect(result.available).toBe(false);
      expect(result.reason).toContain('bloqueado');

      // Clean up
      await prisma.user.delete({ where: { id: user.id } });
      await prisma.user.delete({ where: { id: escalante.id } });
    });

    it('should allow admins to access locked months', async () => {
      // Create an admin user
      const admin = await prisma.user.create({
        data: {
          rg: '88888',
          cpfEncrypted: '88888888888',
          passwordHash: 'hash',
          name: 'Test Admin',
          matricula: '888888',
          role: UserRole.ADMIN,
          ala: Ala.ALA_1,
        },
      });

      // Find a date in Ala 1
      let ala1Date: Date | null = null;
      const startDate = new Date(2025, 11, 1);
      
      for (let i = 0; i < 10; i++) {
        const testDate = new Date(startDate);
        testDate.setDate(startDate.getDate() + i);
        if (calendarService.calculateAlaForDate(testDate) === 1) {
          ala1Date = testDate;
          break;
        }
      }

      expect(ala1Date).not.toBeNull();

      // Lock the month
      await calendarService.setMonthStatus(
        ala1Date!.getFullYear(),
        ala1Date!.getMonth() + 1,
        'locked',
        admin.id
      );

      // Should still be available for admin
      const result = await calendarService.isDateAvailableForUser(
        ala1Date!,
        admin.id,
        admin.role
      );
      expect(result.available).toBe(true);

      // Clean up
      await prisma.user.delete({ where: { id: admin.id } });
    });
  });

  describe('Service Dates for Users', () => {
    it('should return correct service dates for regular ala users', async () => {
      // Create a user in Ala 1
      const user = await prisma.user.create({
        data: {
          rg: '33333',
          cpfEncrypted: '33333333333',
          passwordHash: 'hash',
          name: 'Test User Ala 1',
          matricula: '333333',
          role: UserRole.USER,
          ala: Ala.ALA_1,
        },
      });

      const startDate = new Date(2025, 11, 1);
      const endDate = new Date(2025, 11, 10);

      const serviceDates = await calendarService.getServiceDatesForUser(
        user.id,
        startDate,
        endDate
      );

      // All returned dates should belong to Ala 1
      for (const date of serviceDates) {
        const ala = calendarService.calculateAlaForDate(date);
        expect(ala).toBe(1);
      }

      // Should have approximately 2-3 dates in a 10-day period (every 4 days)
      expect(serviceDates.length).toBeGreaterThanOrEqual(2);
      expect(serviceDates.length).toBeLessThanOrEqual(3);

      // Clean up
      await prisma.user.delete({ where: { id: user.id } });
    });
  });

  describe('Property 58 & 59: Expediente configuration validation', () => {
    // Feature: sgp-bombeiros-auth-system, Property 58: Expediente config validates weekday count
    // Feature: sgp-bombeiros-auth-system, Property 59: Expediente config validates service count
    it('should validate weekdays per week is 3 or 4', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.integer({ min: 0, max: 10 }).filter(n => n !== 3 && n !== 4),
          async (invalidWeekdays) => {
            const user = await prisma.user.create({
              data: {
                rg: `${Math.random().toString().slice(2, 7)}`,
                cpfEncrypted: '99999999999',
                passwordHash: 'hash',
                name: 'Test Admin',
                matricula: `${Math.random().toString().slice(2, 8)}`,
                role: UserRole.SUPERADMIN,
                ala: Ala.ALA_1,
              },
            });

            // Should reject invalid weekday counts
            await expect(
              calendarService.updateExpedienteConfig(
                {
                  weekdaysPerWeek: invalidWeekdays as any,
                  servicesPerMonth: 1,
                  activeWeekdays: [1, 2, 3],
                },
                user.id
              )
            ).rejects.toThrow();

            // Clean up
            await prisma.user.delete({ where: { id: user.id } });
          }
        ),
        { numRuns: 10 } // Reduced runs since we need database
      );
    });

    it('should validate services per month is 1 or 2', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.integer({ min: 0, max: 10 }).filter(n => n !== 1 && n !== 2),
          async (invalidServices) => {
            const user = await prisma.user.create({
              data: {
                rg: `${Math.random().toString().slice(2, 7)}`,
                cpfEncrypted: '99999999999',
                passwordHash: 'hash',
                name: 'Test Admin',
                matricula: `${Math.random().toString().slice(2, 8)}`,
                role: UserRole.SUPERADMIN,
                ala: Ala.ALA_1,
              },
            });

            // Should reject invalid service counts
            await expect(
              calendarService.updateExpedienteConfig(
                {
                  weekdaysPerWeek: 4,
                  servicesPerMonth: invalidServices as any,
                  activeWeekdays: [1, 2, 3, 4],
                },
                user.id
              )
            ).rejects.toThrow();

            // Clean up
            await prisma.user.delete({ where: { id: user.id } });
          }
        ),
        { numRuns: 10 } // Reduced runs since we need database
      );
    });

    it('should accept valid weekday count of 3', async () => {
      const user = await prisma.user.create({
        data: {
          rg: '77777',
          cpfEncrypted: '77777777777',
          passwordHash: 'hash',
          name: 'Test Admin',
          matricula: '777777',
          role: UserRole.SUPERADMIN,
          ala: Ala.ALA_1,
        },
      });

      const config = await calendarService.updateExpedienteConfig(
        {
          weekdaysPerWeek: 3,
          servicesPerMonth: 1,
          activeWeekdays: [1, 2, 3],
        },
        user.id
      );

      expect(config.weekdaysPerWeek).toBe(3);

      // Clean up
      await prisma.user.delete({ where: { id: user.id } });
    });

    it('should accept valid weekday count of 4', async () => {
      const user = await prisma.user.create({
        data: {
          rg: '66666',
          cpfEncrypted: '66666666666',
          passwordHash: 'hash',
          name: 'Test Admin',
          matricula: '666666',
          role: UserRole.SUPERADMIN,
          ala: Ala.ALA_1,
        },
      });

      const config = await calendarService.updateExpedienteConfig(
        {
          weekdaysPerWeek: 4,
          servicesPerMonth: 2,
          activeWeekdays: [1, 2, 3, 4],
        },
        user.id
      );

      expect(config.weekdaysPerWeek).toBe(4);
      expect(config.servicesPerMonth).toBe(2);

      // Clean up
      await prisma.user.delete({ where: { id: user.id } });
    });
  });

  describe('Property 55: Expediente users have two work types recognized', () => {
    // Feature: sgp-bombeiros-auth-system, Property 55: Expediente users have two work types recognized
    it('should recognize both expediente and servico_24h work types for Expediente users', async () => {
      const user = await prisma.user.create({
        data: {
          rg: '55555',
          cpfEncrypted: '55555555555',
          passwordHash: 'hash',
          name: 'Test Expediente User',
          matricula: '555555',
          role: UserRole.USER,
          ala: Ala.EXPEDIENTE,
        },
      });

      // Test that Expediente users can have weekday work
      const config = await calendarService.getExpedienteConfig();
      expect(config.weekdaysPerWeek).toBeGreaterThanOrEqual(3);
      expect(config.weekdaysPerWeek).toBeLessThanOrEqual(4);

      // Test that Expediente users can have 24h services
      expect(config.servicesPerMonth).toBeGreaterThanOrEqual(1);
      expect(config.servicesPerMonth).toBeLessThanOrEqual(2);

      // Test scheduling a 24h service
      const serviceDate = new Date(2025, 11, 15);
      await calendarService.scheduleExpedienteService(user.id, serviceDate);

      // Verify the service was scheduled
      const services = await calendarService.getExpedienteServicesForUser(
        user.id,
        2025,
        12
      );
      expect(services.length).toBe(1);
      expect(services[0].getDate()).toBe(15);

      // Clean up
      await prisma.user.delete({ where: { id: user.id } });
    });

    it('should differentiate between weekday work and 24h services', async () => {
      const user = await prisma.user.create({
        data: {
          rg: '44444',
          cpfEncrypted: '44444444444',
          passwordHash: 'hash',
          name: 'Test Expediente User 2',
          matricula: '444444',
          role: UserRole.USER,
          ala: Ala.EXPEDIENTE,
        },
      });

      // Check if a weekday is an expediente workday
      const monday = new Date(2025, 11, 1); // December 1, 2025 is a Monday
      const isWorkday = await calendarService.isExpedienteWorkday(monday);
      
      // Should be true if Monday is in the active weekdays
      const config = await calendarService.getExpedienteConfig();
      const expectedIsWorkday = config.activeWeekdays.includes(1); // 1 = Monday
      expect(isWorkday).toBe(expectedIsWorkday);

      // Schedule a 24h service on a different date
      const serviceDate = new Date(2025, 11, 20);
      await calendarService.scheduleExpedienteService(user.id, serviceDate);

      // Get all service dates (should include both weekdays and 24h services)
      const startDate = new Date(2025, 11, 1);
      const endDate = new Date(2025, 11, 31);
      const serviceDates = await calendarService.getServiceDatesForUser(
        user.id,
        startDate,
        endDate
      );

      // Should have multiple dates (weekdays + 24h service)
      expect(serviceDates.length).toBeGreaterThan(1);

      // Clean up
      await prisma.user.delete({ where: { id: user.id } });
    });

    it('should reject scheduling 24h services for non-Expediente users', async () => {
      const user = await prisma.user.create({
        data: {
          rg: '11122',
          cpfEncrypted: '11122222222',
          passwordHash: 'hash',
          name: 'Test Regular User',
          matricula: '111222',
          role: UserRole.USER,
          ala: Ala.ALA_1,
        },
      });

      const serviceDate = new Date(2025, 11, 15);

      // Should reject scheduling for non-Expediente user
      await expect(
        calendarService.scheduleExpedienteService(user.id, serviceDate)
      ).rejects.toThrow('não pertence à Ala Expediente');

      // Clean up
      await prisma.user.delete({ where: { id: user.id } });
    });
  });
});
