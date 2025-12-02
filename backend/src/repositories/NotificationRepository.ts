import { PrismaClient, Notification, NotificationType, Prisma } from '@prisma/client';
import { NotFoundError, DatabaseError } from './errors';

export interface CreateNotificationData {
  userId: number;
  message: string;
  type: NotificationType;
  relatedPermutaId?: number;
}

export interface NotificationWithRelations extends Notification {
  relatedPermuta?: {
    id: number;
    requesterId: number;
    substituteId?: number | null;
    status: string;
  } | null;
}

export class NotificationRepository {
  constructor(private prisma: PrismaClient) {}

  /**
   * Create a new notification
   */
  async create(data: CreateNotificationData): Promise<Notification> {
    try {
      return await this.prisma.notification.create({
        data: {
          userId: data.userId,
          message: data.message,
          type: data.type,
          relatedPermutaId: data.relatedPermutaId,
        },
      });
    } catch (error) {
      throw new DatabaseError('Failed to create notification', error);
    }
  }

  /**
   * Find notification by ID
   */
  async findById(id: number): Promise<Notification | null> {
    try {
      return await this.prisma.notification.findUnique({
        where: { id },
      });
    } catch (error) {
      throw new DatabaseError('Failed to find notification by ID', error);
    }
  }

  /**
   * Find all notifications for a user
   */
  async findByUserId(userId: number): Promise<NotificationWithRelations[]> {
    try {
      return await this.prisma.notification.findMany({
        where: { userId },
        include: {
          relatedPermuta: {
            select: {
              id: true,
              requesterId: true,
              substituteId: true,
              status: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      }) as NotificationWithRelations[];
    } catch (error) {
      throw new DatabaseError('Failed to find notifications by user ID', error);
    }
  }

  /**
   * Find unread notifications for a user
   */
  async findUnreadByUserId(userId: number): Promise<NotificationWithRelations[]> {
    try {
      return await this.prisma.notification.findMany({
        where: {
          userId,
          isRead: false,
        },
        include: {
          relatedPermuta: {
            select: {
              id: true,
              requesterId: true,
              substituteId: true,
              status: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      }) as NotificationWithRelations[];
    } catch (error) {
      throw new DatabaseError('Failed to find unread notifications', error);
    }
  }

  /**
   * Count unread notifications for a user
   */
  async countUnreadByUserId(userId: number): Promise<number> {
    try {
      return await this.prisma.notification.count({
        where: {
          userId,
          isRead: false,
        },
      });
    } catch (error) {
      throw new DatabaseError('Failed to count unread notifications', error);
    }
  }

  /**
   * Mark notification as read
   */
  async markAsRead(id: number): Promise<Notification> {
    try {
      return await this.prisma.notification.update({
        where: { id },
        data: { isRead: true },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2025') {
          throw new NotFoundError('Notification', id);
        }
      }
      throw new DatabaseError('Failed to mark notification as read', error);
    }
  }

  /**
   * Mark all notifications as read for a user
   */
  async markAllAsReadByUserId(userId: number): Promise<number> {
    try {
      const result = await this.prisma.notification.updateMany({
        where: {
          userId,
          isRead: false,
        },
        data: { isRead: true },
      });
      return result.count;
    } catch (error) {
      throw new DatabaseError('Failed to mark all notifications as read', error);
    }
  }

  /**
   * Delete notification
   */
  async delete(id: number): Promise<void> {
    try {
      await this.prisma.notification.delete({
        where: { id },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2025') {
          throw new NotFoundError('Notification', id);
        }
      }
      throw new DatabaseError('Failed to delete notification', error);
    }
  }

  /**
   * Delete all notifications for a user
   */
  async deleteByUserId(userId: number): Promise<number> {
    try {
      const result = await this.prisma.notification.deleteMany({
        where: { userId },
      });
      return result.count;
    } catch (error) {
      throw new DatabaseError('Failed to delete notifications by user ID', error);
    }
  }

  /**
   * Delete old read notifications
   */
  async deleteOldRead(olderThan: Date): Promise<number> {
    try {
      const result = await this.prisma.notification.deleteMany({
        where: {
          isRead: true,
          createdAt: {
            lt: olderThan,
          },
        },
      });
      return result.count;
    } catch (error) {
      throw new DatabaseError('Failed to delete old read notifications', error);
    }
  }

  /**
   * Find notifications by type
   */
  async findByType(userId: number, type: NotificationType): Promise<NotificationWithRelations[]> {
    try {
      return await this.prisma.notification.findMany({
        where: {
          userId,
          type,
        },
        include: {
          relatedPermuta: {
            select: {
              id: true,
              requesterId: true,
              substituteId: true,
              status: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      }) as NotificationWithRelations[];
    } catch (error) {
      throw new DatabaseError('Failed to find notifications by type', error);
    }
  }

  /**
   * Find notifications related to a permuta
   */
  async findByPermutaId(permutaId: number): Promise<Notification[]> {
    try {
      return await this.prisma.notification.findMany({
        where: { relatedPermutaId: permutaId },
        orderBy: { createdAt: 'desc' },
      });
    } catch (error) {
      throw new DatabaseError('Failed to find notifications by permuta ID', error);
    }
  }
}
