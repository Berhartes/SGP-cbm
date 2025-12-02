import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { NotificationService } from './notificationService';
import { UserService } from './userService';
import { PermutaService } from './permutaService';
import prisma from '../lib/prisma';
import { NotificationType, Ala } from '@prisma/client';
import fc from 'fast-check';

describe('NotificationService', () => {
  let notificationService: NotificationService;
  let userService: UserService;
  let permutaService: PermutaService;

  beforeEach(async () => {
    notificationService = new NotificationService();
    userService = new UserService();
    permutaService = new PermutaService();

    // Clean up test data
    await prisma.notification.deleteMany({});
    await prisma.permutaHistory.deleteMany({});
    await prisma.permuta.deleteMany({});
    await prisma.user.deleteMany({});
  });

  afterEach(async () => {
    // Clean up test data
    await prisma.notification.deleteMany({});
    await prisma.permutaHistory.deleteMany({});
    await prisma.permuta.deleteMany({});
    await prisma.user.deleteMany({});
  });

  describe('createNotification', () => {
    it('should create a notification with different types', async () => {
      const user = await userService.createUser({
        rg: '12345',
        cpf: '12345678901',
        password: 'password123',
        name: 'Test User',
        matricula: 'MAT001',
        ala: Ala.ALA_1,
      });

      const notification = await notificationService.createNotification({
        userId: user.id,
        message: 'Test notification',
        type: NotificationType.PERMUTA_CREATED,
      });

      expect(notification).toBeDefined();
      expect(notification.userId).toBe(user.id);
      expect(notification.message).toBe('Test notification');
      expect(notification.type).toBe(NotificationType.PERMUTA_CREATED);
      expect(notification.isRead).toBe(false);
    });
  });

  describe('getUnreadNotifications', () => {
    it('should return only unread notifications for a user', async () => {
      const user = await userService.createUser({
        rg: '12345',
        cpf: '12345678901',
        password: 'password123',
        name: 'Test User',
        matricula: 'MAT001',
        ala: Ala.ALA_1,
      });

      // Create unread notification
      const unread = await notificationService.createNotification({
        userId: user.id,
        message: 'Unread notification',
        type: NotificationType.PERMUTA_CREATED,
      });

      // Create and mark as read
      const read = await notificationService.createNotification({
        userId: user.id,
        message: 'Read notification',
        type: NotificationType.PERMUTA_CREATED,
      });
      await notificationService.markAsRead(read.id);

      const unreadNotifications = await notificationService.getUnreadNotifications(user.id);

      expect(unreadNotifications).toHaveLength(1);
      expect(unreadNotifications[0].id).toBe(unread.id);
      expect(unreadNotifications[0].isRead).toBe(false);
    });
  });

  describe('markAsRead', () => {
    it('should mark a notification as read', async () => {
      const user = await userService.createUser({
        rg: '12345',
        cpf: '12345678901',
        password: 'password123',
        name: 'Test User',
        matricula: 'MAT001',
        ala: Ala.ALA_1,
      });

      const notification = await notificationService.createNotification({
        userId: user.id,
        message: 'Test notification',
        type: NotificationType.PERMUTA_CREATED,
      });

      expect(notification.isRead).toBe(false);

      const updated = await notificationService.markAsRead(notification.id);

      expect(updated.isRead).toBe(true);
    });
  });

  describe('markAllAsRead', () => {
    it('should mark all notifications as read for a user', async () => {
      const user = await userService.createUser({
        rg: '12345',
        cpf: '12345678901',
        password: 'password123',
        name: 'Test User',
        matricula: 'MAT001',
        ala: Ala.ALA_1,
      });

      // Create multiple unread notifications
      await notificationService.createNotification({
        userId: user.id,
        message: 'Notification 1',
        type: NotificationType.PERMUTA_CREATED,
      });
      await notificationService.createNotification({
        userId: user.id,
        message: 'Notification 2',
        type: NotificationType.PERMUTA_CREATED,
      });

      const count = await notificationService.markAllAsRead(user.id);

      expect(count).toBe(2);

      const unread = await notificationService.getUnreadNotifications(user.id);
      expect(unread).toHaveLength(0);
    });
  });

  describe('notifyRoleChange', () => {
    it('should create a role change notification', async () => {
      const user = await userService.createUser({
        rg: '12345',
        cpf: '12345678901',
        password: 'password123',
        name: 'Test User',
        matricula: 'MAT001',
        ala: Ala.ALA_1,
      });

      const notification = await notificationService.notifyRoleChange(
        user.id,
        'ADMIN',
        'Super Admin'
      );

      expect(notification).toBeDefined();
      expect(notification.userId).toBe(user.id);
      expect(notification.type).toBe(NotificationType.ROLE_CHANGED);
      expect(notification.message).toContain('ADMIN');
      expect(notification.message).toContain('Super Admin');
    });
  });

  describe('Property 44: Substitute assignment creates notification', () => {
    // Feature: sgp-bombeiros-auth-system, Property 44: Substitute assignment creates notification
    // Validates: Requirements 16.2
    it('should create notification when substitute is assigned', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            requesterRg: fc.string({ minLength: 5, maxLength: 7 }),
            substituteRg: fc.string({ minLength: 5, maxLength: 7 }),
            requesterName: fc.string({ minLength: 3, maxLength: 50 }),
            substituteName: fc.string({ minLength: 3, maxLength: 50 }),
          }),
          async ({ requesterRg, substituteRg, requesterName, substituteName }) => {
            // Ensure RGs are different
            if (requesterRg === substituteRg) return;

            // Create requester
            const requester = await userService.createUser({
              rg: requesterRg,
              cpf: '12345678901',
              password: 'password123',
              name: requesterName,
              matricula: `MAT${requesterRg}`,
              ala: Ala.ALA_1,
            });

            // Create substitute
            const substitute = await userService.createUser({
              rg: substituteRg,
              cpf: '98765432109',
              password: 'password123',
              name: substituteName,
              matricula: `MAT${substituteRg}`,
              ala: Ala.ALA_1,
            });

            // Create permuta
            const dateOut = new Date('2025-12-15');
            const dateIn = new Date('2025-12-17');

            const permuta = await permutaService.createPermuta({
              requesterId: requester.id,
              dateOut,
              dateIn,
            });

            // Get notification count before
            const beforeCount = await notificationService.getUnreadCount(substitute.id);

            // Assign substitute (this should trigger notification)
            await notificationService.notifySubstituteAssignment(permuta.id, substitute.id);

            // Get notification count after
            const afterCount = await notificationService.getUnreadCount(substitute.id);

            // Verify notification was created
            expect(afterCount).toBe(beforeCount + 1);

            // Verify notification details
            const notifications = await notificationService.getUnreadNotifications(substitute.id);
            const notification = notifications.find(n => n.relatedPermutaId === permuta.id);

            expect(notification).toBeDefined();
            expect(notification!.type).toBe(NotificationType.SUBSTITUTE_ASSIGNED);
            expect(notification!.message).toContain(`#${permuta.id}`);
            expect(notification!.message).toContain(requesterName);
          }
        ),
        { numRuns: 10 } // Reduced for faster tests
      );
    });
  });

  describe('Property 45: Homologation creates notifications for both parties', () => {
    // Feature: sgp-bombeiros-auth-system, Property 45: Homologation creates notifications for both parties
    // Validates: Requirements 16.3
    it('should create exactly two notifications when permuta is homologated', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            requesterRg: fc.string({ minLength: 5, maxLength: 7 }),
            substituteRg: fc.string({ minLength: 5, maxLength: 7 }),
            requesterName: fc.string({ minLength: 3, maxLength: 50 }),
            substituteName: fc.string({ minLength: 3, maxLength: 50 }),
          }),
          async ({ requesterRg, substituteRg, requesterName, substituteName }) => {
            // Ensure RGs are different
            if (requesterRg === substituteRg) return;

            // Create requester
            const requester = await userService.createUser({
              rg: requesterRg,
              cpf: '12345678901',
              password: 'password123',
              name: requesterName,
              matricula: `MAT${requesterRg}`,
              ala: Ala.ALA_1,
            });

            // Create substitute
            const substitute = await userService.createUser({
              rg: substituteRg,
              cpf: '98765432109',
              password: 'password123',
              name: substituteName,
              matricula: `MAT${substituteRg}`,
              ala: Ala.ALA_1,
            });

            // Create permuta with substitute
            const dateOut = new Date('2025-12-15');
            const dateIn = new Date('2025-12-17');

            const permuta = await permutaService.createPermuta({
              requesterId: requester.id,
              substituteId: substitute.id,
              dateOut,
              dateIn,
            });

            // Get notification counts before
            const requesterBeforeCount = await notificationService.getUnreadCount(requester.id);
            const substituteBeforeCount = await notificationService.getUnreadCount(substitute.id);

            // Notify homologation
            const notifications = await notificationService.notifyHomologation(permuta.id);

            // Verify exactly 2 notifications were created
            expect(notifications).toHaveLength(2);

            // Get notification counts after
            const requesterAfterCount = await notificationService.getUnreadCount(requester.id);
            const substituteAfterCount = await notificationService.getUnreadCount(substitute.id);

            // Verify both parties received notifications
            expect(requesterAfterCount).toBe(requesterBeforeCount + 1);
            expect(substituteAfterCount).toBe(substituteBeforeCount + 1);

            // Verify notification types
            const requesterNotifications = await notificationService.getUnreadNotifications(requester.id);
            const substituteNotifications = await notificationService.getUnreadNotifications(substitute.id);

            const requesterNotif = requesterNotifications.find(n => n.relatedPermutaId === permuta.id);
            const substituteNotif = substituteNotifications.find(n => n.relatedPermutaId === permuta.id);

            expect(requesterNotif).toBeDefined();
            expect(requesterNotif!.type).toBe(NotificationType.HOMOLOGATED);
            expect(requesterNotif!.message).toContain(`#${permuta.id}`);

            expect(substituteNotif).toBeDefined();
            expect(substituteNotif!.type).toBe(NotificationType.HOMOLOGATED);
            expect(substituteNotif!.message).toContain(`#${permuta.id}`);
          }
        ),
        { numRuns: 10 } // Reduced for faster tests
      );
    });
  });
});
