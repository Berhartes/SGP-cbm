import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import { app } from '../index';
import prisma from '../lib/prisma';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { NotificationType } from '@prisma/client';

describe('Notification Routes Integration Tests', () => {
  let user1Token: string;
  let user2Token: string;
  let user1Id: number;
  let user2Id: number;
  let notification1Id: number;
  let notification2Id: number;

  beforeEach(async () => {
    // Clean up database
    await prisma.notification.deleteMany();
    await prisma.session.deleteMany();
    await prisma.user.deleteMany();

    // Create test users
    const passwordHash = await bcrypt.hash('Test123', 12);
    
    const user1 = await prisma.user.create({
      data: {
        rg: '11111',
        cpfEncrypted: '11111111111',
        passwordHash,
        name: 'User One',
        matricula: 'USR001',
        role: 'USER',
        ala: 'ALA_1',
        isFirstLogin: false,
      },
    });
    user1Id = user1.id;

    const user2 = await prisma.user.create({
      data: {
        rg: '22222',
        cpfEncrypted: '22222222222',
        passwordHash,
        name: 'User Two',
        matricula: 'USR002',
        role: 'USER',
        ala: 'ALA_2',
        isFirstLogin: false,
      },
    });
    user2Id = user2.id;

    // Generate tokens
    const secret = process.env.JWT_SECRET || 'test-secret-key';
    user1Token = jwt.sign(
      { id: user1Id, rg: '11111', role: 'USER' },
      secret,
      { expiresIn: '8h' }
    );
    user2Token = jwt.sign(
      { id: user2Id, rg: '22222', role: 'USER' },
      secret,
      { expiresIn: '8h' }
    );

    // Create notifications for user1
    const notif1 = await prisma.notification.create({
      data: {
        userId: user1Id,
        message: 'Test notification 1',
        type: NotificationType.PERMUTA_CREATED,
        isRead: false,
      },
    });
    notification1Id = notif1.id;

    const notif2 = await prisma.notification.create({
      data: {
        userId: user1Id,
        message: 'Test notification 2',
        type: NotificationType.SUBSTITUTE_ASSIGNED,
        isRead: false,
      },
    });
    notification2Id = notif2.id;

    // Create a read notification for user1
    await prisma.notification.create({
      data: {
        userId: user1Id,
        message: 'Read notification',
        type: NotificationType.HOMOLOGATED,
        isRead: true,
      },
    });

    // Create notification for user2
    await prisma.notification.create({
      data: {
        userId: user2Id,
        message: 'User 2 notification',
        type: NotificationType.ROLE_CHANGED,
        isRead: false,
      },
    });
  });

  afterEach(async () => {
    await prisma.notification.deleteMany();
    await prisma.session.deleteMany();
    await prisma.user.deleteMany();
  });

  describe('GET /api/notifications', () => {
    it('should return all notifications for authenticated user', async () => {
      const response = await request(app)
        .get('/api/notifications')
        .set('Authorization', `Bearer ${user1Token}`);

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('notifications');
      expect(response.body).toHaveProperty('unreadCount');
      expect(Array.isArray(response.body.notifications)).toBe(true);
      expect(response.body.notifications.length).toBe(3); // 2 unread + 1 read
      expect(response.body.unreadCount).toBe(2);
    });

    it('should return only unread notifications when unreadOnly=true', async () => {
      const response = await request(app)
        .get('/api/notifications')
        .query({ unreadOnly: 'true' })
        .set('Authorization', `Bearer ${user1Token}`);

      expect(response.status).toBe(200);
      expect(response.body.notifications.length).toBe(2);
      
      // All notifications should be unread
      response.body.notifications.forEach((notif: any) => {
        expect(notif.isRead).toBe(false);
      });
    });

    it('should only return notifications for the authenticated user', async () => {
      const response = await request(app)
        .get('/api/notifications')
        .set('Authorization', `Bearer ${user1Token}`);

      expect(response.status).toBe(200);
      
      // All notifications should belong to user1
      response.body.notifications.forEach((notif: any) => {
        expect(notif.userId).toBe(user1Id);
      });
    });

    it('should deny access without authentication', async () => {
      const response = await request(app).get('/api/notifications');

      expect(response.status).toBe(401);
      expect(response.body.error.code).toBe('MISSING_TOKEN');
    });

    it('should include notification details', async () => {
      const response = await request(app)
        .get('/api/notifications')
        .set('Authorization', `Bearer ${user1Token}`);

      expect(response.status).toBe(200);
      
      const notification = response.body.notifications[0];
      expect(notification).toHaveProperty('id');
      expect(notification).toHaveProperty('userId');
      expect(notification).toHaveProperty('message');
      expect(notification).toHaveProperty('type');
      expect(notification).toHaveProperty('isRead');
      expect(notification).toHaveProperty('createdAt');
    });
  });

  describe('PUT /api/notifications/:id/read', () => {
    it('should mark notification as read', async () => {
      const response = await request(app)
        .put(`/api/notifications/${notification1Id}/read`)
        .set('Authorization', `Bearer ${user1Token}`);

      expect(response.status).toBe(200);
      expect(response.body.id).toBe(notification1Id);
      expect(response.body.isRead).toBe(true);

      // Verify in database
      const notification = await prisma.notification.findUnique({
        where: { id: notification1Id },
      });
      expect(notification?.isRead).toBe(true);
    });

    it('should not allow marking another user\'s notification', async () => {
      const response = await request(app)
        .put(`/api/notifications/${notification1Id}/read`)
        .set('Authorization', `Bearer ${user2Token}`);

      expect(response.status).toBe(404);
      expect(response.body.error.code).toBe('NOTIFICATION_NOT_FOUND');
    });

    it('should return 404 for non-existent notification', async () => {
      const response = await request(app)
        .put('/api/notifications/99999/read')
        .set('Authorization', `Bearer ${user1Token}`);

      expect(response.status).toBe(404);
      expect(response.body.error.code).toBe('NOTIFICATION_NOT_FOUND');
    });

    it('should validate notification ID', async () => {
      const response = await request(app)
        .put('/api/notifications/invalid/read')
        .set('Authorization', `Bearer ${user1Token}`);

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should deny access without authentication', async () => {
      const response = await request(app).put(
        `/api/notifications/${notification1Id}/read`
      );

      expect(response.status).toBe(401);
      expect(response.body.error.code).toBe('MISSING_TOKEN');
    });
  });

  describe('PUT /api/notifications/read-all', () => {
    it('should mark all notifications as read for user', async () => {
      const response = await request(app)
        .put('/api/notifications/read-all')
        .set('Authorization', `Bearer ${user1Token}`);

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('message');
      expect(response.body).toHaveProperty('count');
      expect(response.body.count).toBe(2); // 2 unread notifications

      // Verify in database
      const unreadCount = await prisma.notification.count({
        where: {
          userId: user1Id,
          isRead: false,
        },
      });
      expect(unreadCount).toBe(0);
    });

    it('should only affect the authenticated user\'s notifications', async () => {
      await request(app)
        .put('/api/notifications/read-all')
        .set('Authorization', `Bearer ${user1Token}`);

      // User2's notifications should still be unread
      const user2UnreadCount = await prisma.notification.count({
        where: {
          userId: user2Id,
          isRead: false,
        },
      });
      expect(user2UnreadCount).toBe(1);
    });

    it('should return 0 count if no unread notifications', async () => {
      // Mark all as read first
      await request(app)
        .put('/api/notifications/read-all')
        .set('Authorization', `Bearer ${user1Token}`);

      // Try again
      const response = await request(app)
        .put('/api/notifications/read-all')
        .set('Authorization', `Bearer ${user1Token}`);

      expect(response.status).toBe(200);
      expect(response.body.count).toBe(0);
    });

    it('should deny access without authentication', async () => {
      const response = await request(app).put('/api/notifications/read-all');

      expect(response.status).toBe(401);
      expect(response.body.error.code).toBe('MISSING_TOKEN');
    });
  });
});
