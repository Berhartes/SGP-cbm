import { NotificationRepository } from '../repositories/NotificationRepository';
import { NotificationType } from '@prisma/client';
import prisma from '../lib/prisma';

export interface CreateNotificationDTO {
  userId: number;
  message: string;
  type: NotificationType;
  relatedPermutaId?: number;
}

export interface NotificationDTO {
  id: number;
  userId: number;
  message: string;
  type: NotificationType;
  isRead: boolean;
  relatedPermutaId?: number | null;
  createdAt: Date;
}

/**
 * NotificationService
 * Handles all notification-related business logic
 * Implements Requirements: 16.1, 16.2, 16.3, 5.5
 */
export class NotificationService {
  private notificationRepo: NotificationRepository;

  constructor() {
    this.notificationRepo = new NotificationRepository(prisma);
  }

  /**
   * Create a notification with different types
   * Implements Requirement 16.1
   */
  async createNotification(data: CreateNotificationDTO): Promise<NotificationDTO> {
    const notification = await this.notificationRepo.create({
      userId: data.userId,
      message: data.message,
      type: data.type,
      relatedPermutaId: data.relatedPermutaId,
    });

    return this.mapToDTO(notification);
  }

  /**
   * Get unread notifications for a user
   * Implements Requirement 16.1
   */
  async getUnreadNotifications(userId: number): Promise<NotificationDTO[]> {
    const notifications = await this.notificationRepo.findUnreadByUserId(userId);
    return notifications.map(n => this.mapToDTO(n));
  }

  /**
   * Get all notifications for a user
   */
  async getAllNotifications(userId: number): Promise<NotificationDTO[]> {
    const notifications = await this.notificationRepo.findByUserId(userId);
    return notifications.map(n => this.mapToDTO(n));
  }

  /**
   * Get count of unread notifications for a user
   */
  async getUnreadCount(userId: number): Promise<number> {
    return await this.notificationRepo.countUnreadByUserId(userId);
  }

  /**
   * Mark a notification as read
   * Implements Requirement 16.1
   */
  async markAsRead(notificationId: number): Promise<NotificationDTO> {
    const notification = await this.notificationRepo.markAsRead(notificationId);
    return this.mapToDTO(notification);
  }

  /**
   * Mark all notifications as read for a user
   * Implements Requirement 16.1
   */
  async markAllAsRead(userId: number): Promise<number> {
    return await this.notificationRepo.markAllAsReadByUserId(userId);
  }

  /**
   * Notify user when they are assigned as substitute
   * Implements Requirement 16.2
   * 
   * Property 44: Substitute assignment creates notification
   */
  async notifySubstituteAssignment(permutaId: number, substituteId: number): Promise<NotificationDTO> {
    // Get permuta details to create meaningful message
    const permuta = await prisma.permuta.findUnique({
      where: { id: permutaId },
      include: {
        requester: {
          select: { name: true },
        },
      },
    });

    if (!permuta) {
      throw new Error(`Permuta ${permutaId} not found`);
    }

    const message = `Você foi designado como substituto na permuta #${permutaId} de ${permuta.requester.name}`;

    return await this.createNotification({
      userId: substituteId,
      message,
      type: NotificationType.SUBSTITUTE_ASSIGNED,
      relatedPermutaId: permutaId,
    });
  }

  /**
   * Notify both parties when a permuta is homologated
   * Implements Requirement 16.3
   * 
   * Property 45: Homologation creates notifications for both parties
   */
  async notifyHomologation(permutaId: number): Promise<NotificationDTO[]> {
    // Get permuta details
    const permuta = await prisma.permuta.findUnique({
      where: { id: permutaId },
      include: {
        requester: {
          select: { id: true, name: true },
        },
        substitute: {
          select: { id: true, name: true },
        },
      },
    });

    if (!permuta) {
      throw new Error(`Permuta ${permutaId} not found`);
    }

    if (!permuta.substitute) {
      throw new Error(`Permuta ${permutaId} has no substitute`);
    }

    const notifications: NotificationDTO[] = [];

    // Notify requester
    const requesterNotification = await this.createNotification({
      userId: permuta.requester.id,
      message: `Sua permuta #${permutaId} foi homologada`,
      type: NotificationType.HOMOLOGATED,
      relatedPermutaId: permutaId,
    });
    notifications.push(requesterNotification);

    // Notify substitute
    const substituteNotification = await this.createNotification({
      userId: permuta.substitute.id,
      message: `A permuta #${permutaId} em que você é substituto foi homologada`,
      type: NotificationType.HOMOLOGATED,
      relatedPermutaId: permutaId,
    });
    notifications.push(substituteNotification);

    return notifications;
  }

  /**
   * Notify user when their role is changed
   * Implements Requirement 5.5
   */
  async notifyRoleChange(userId: number, newRole: string, changedBy: string): Promise<NotificationDTO> {
    const message = `Seu perfil foi alterado para ${newRole} por ${changedBy}`;

    return await this.createNotification({
      userId,
      message,
      type: NotificationType.ROLE_CHANGED,
    });
  }

  /**
   * Notify user when a permuta is created
   */
  async notifyPermutaCreated(permutaId: number, userId: number): Promise<NotificationDTO> {
    const message = `Permuta #${permutaId} foi criada com sucesso`;

    return await this.createNotification({
      userId,
      message,
      type: NotificationType.PERMUTA_CREATED,
      relatedPermutaId: permutaId,
    });
  }

  /**
   * Notify user when signature is required
   */
  async notifySignatureRequired(permutaId: number, userId: number, role: 'requester' | 'substitute'): Promise<NotificationDTO> {
    const roleText = role === 'requester' ? 'solicitante' : 'substituto';
    const message = `Sua assinatura como ${roleText} é necessária na permuta #${permutaId}`;

    return await this.createNotification({
      userId,
      message,
      type: NotificationType.SIGNATURE_REQUIRED,
      relatedPermutaId: permutaId,
    });
  }

  /**
   * Delete old read notifications (cleanup utility)
   */
  async deleteOldReadNotifications(daysOld: number = 30): Promise<number> {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysOld);
    return await this.notificationRepo.deleteOldRead(cutoffDate);
  }

  /**
   * Map database notification to DTO
   */
  private mapToDTO(notification: any): NotificationDTO {
    return {
      id: notification.id,
      userId: notification.userId,
      message: notification.message,
      type: notification.type,
      isRead: notification.isRead,
      relatedPermutaId: notification.relatedPermutaId,
      createdAt: notification.createdAt,
    };
  }
}
