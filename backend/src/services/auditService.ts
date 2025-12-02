import { AuditLogRepository, CreateAuditLogData, AuditLogFilters } from '../repositories/AuditLogRepository';
import { UserRepository } from '../repositories/UserRepository';
import prisma from '../lib/prisma';

export interface LogActionData {
  userId?: number;
  actionType: string;
  entityType?: string;
  entityId?: number;
  description: string;
  ipAddress?: string;
  metadata?: Record<string, any>;
}

export interface LogLoginData {
  userId?: number;
  success: boolean;
  rg: string;
  ipAddress?: string;
  userAgent?: string;
}

export interface LogPermutaActionData {
  permutaId: number;
  userId: number;
  action: string;
  description?: string;
  ipAddress?: string;
}

export interface LogRoleChangeData {
  targetUserId: number;
  adminId: number;
  oldRole: string;
  newRole: string;
}

export interface QueryLogsOptions {
  filters?: AuditLogFilters;
  page?: number;
  pageSize?: number;
}

export class AuditService {
  private auditLogRepository: AuditLogRepository;
  private userRepository: UserRepository;

  constructor() {
    this.auditLogRepository = new AuditLogRepository(prisma);
    this.userRepository = new UserRepository(prisma);
  }

  /**
   * Generic method to log any action
   * Implements Requirements 12.1, 12.2, 12.3, 12.4
   */
  async logAction(data: LogActionData): Promise<void> {
    try {
      await this.auditLogRepository.create({
        userId: data.userId,
        actionType: data.actionType,
        entityType: data.entityType,
        entityId: data.entityId,
        description: data.description,
        ipAddress: data.ipAddress,
        metadata: data.metadata,
      });
    } catch (error) {
      console.error('Failed to log action:', error);
      // Don't throw - logging failures shouldn't break the application
    }
  }

  /**
   * Log login/logout events with IP and user agent
   * Implements Requirements 12.1
   */
  async logLogin(data: LogLoginData): Promise<void> {
    try {
      const actionType = data.success ? 'LOGIN_SUCCESS' : 'LOGIN_FAILED';
      
      let description: string;
      if (data.success && data.userId) {
        const user = await this.userRepository.findById(data.userId);
        description = user 
          ? `User ${user.name} (RG: ${data.rg}) logged in successfully`
          : `User with RG ${data.rg} logged in successfully`;
      } else {
        description = `Failed login attempt for RG: ${data.rg}`;
      }

      await this.auditLogRepository.create({
        userId: data.userId,
        actionType,
        description,
        ipAddress: data.ipAddress,
        metadata: {
          rg: data.rg,
          userAgent: data.userAgent,
        },
      });
    } catch (error) {
      console.error('Failed to log login event:', error);
    }
  }

  /**
   * Log logout event
   * Implements Requirements 12.1
   */
  async logLogout(userId: number, ipAddress?: string): Promise<void> {
    try {
      const user = await this.userRepository.findById(userId);
      const description = user
        ? `User ${user.name} (RG: ${user.rg}) logged out`
        : `User ID ${userId} logged out`;

      await this.auditLogRepository.create({
        userId,
        actionType: 'LOGOUT',
        description,
        ipAddress,
      });
    } catch (error) {
      console.error('Failed to log logout event:', error);
    }
  }

  /**
   * Log permuta-related actions
   * Implements Requirements 12.2
   */
  async logPermutaAction(data: LogPermutaActionData): Promise<void> {
    try {
      const user = await this.userRepository.findById(data.userId);
      const userName = user ? user.name : `User ID ${data.userId}`;

      const description = data.description || `${userName} performed ${data.action} on permuta ${data.permutaId}`;

      await this.auditLogRepository.create({
        userId: data.userId,
        actionType: `PERMUTA_${data.action.toUpperCase()}`,
        entityType: 'PERMUTA',
        entityId: data.permutaId,
        description,
        ipAddress: data.ipAddress,
        metadata: {
          permutaId: data.permutaId,
          action: data.action,
        },
      });
    } catch (error) {
      console.error('Failed to log permuta action:', error);
    }
  }

  /**
   * Log role change events
   * Implements Requirements 12.3, 5.4
   */
  async logRoleChange(data: LogRoleChangeData): Promise<void> {
    try {
      const targetUser = await this.userRepository.findById(data.targetUserId);
      const admin = await this.userRepository.findById(data.adminId);

      const targetUserName = targetUser ? targetUser.name : `User ID ${data.targetUserId}`;
      const adminName = admin ? admin.name : `Admin ID ${data.adminId}`;

      const description = `${adminName} changed role of ${targetUserName} from ${data.oldRole} to ${data.newRole}`;

      await this.auditLogRepository.create({
        userId: data.adminId,
        actionType: 'ROLE_CHANGE',
        entityType: 'USER',
        entityId: data.targetUserId,
        description,
        metadata: {
          targetUserId: data.targetUserId,
          oldRole: data.oldRole,
          newRole: data.newRole,
        },
      });
    } catch (error) {
      console.error('Failed to log role change:', error);
    }
  }

  /**
   * Query audit logs with filters and pagination
   * Implements Requirements 12.5
   */
  async queryLogs(options: QueryLogsOptions = {}) {
    try {
      const { filters = {}, page = 1, pageSize = 50 } = options;

      // Calculate pagination
      const skip = (page - 1) * pageSize;
      const take = pageSize;

      // Get logs with filters
      const logs = await this.auditLogRepository.findWithFilters(filters, take);

      // Get total count for pagination
      const totalCount = await this.auditLogRepository.count(filters);

      return {
        logs,
        pagination: {
          page,
          pageSize,
          totalCount,
          totalPages: Math.ceil(totalCount / pageSize),
        },
      };
    } catch (error) {
      console.error('Failed to query logs:', error);
      throw error;
    }
  }

  /**
   * Get recent audit logs
   * Implements Requirements 12.5
   */
  async getRecentLogs(limit: number = 100) {
    try {
      return await this.auditLogRepository.findRecent(limit);
    } catch (error) {
      console.error('Failed to get recent logs:', error);
      throw error;
    }
  }

  /**
   * Get audit logs for a specific user
   * Implements Requirements 12.5
   */
  async getLogsByUser(userId: number, limit?: number) {
    try {
      return await this.auditLogRepository.findByUserId(userId, limit);
    } catch (error) {
      console.error('Failed to get logs by user:', error);
      throw error;
    }
  }

  /**
   * Get audit logs for a specific entity
   * Implements Requirements 12.5
   */
  async getLogsByEntity(entityType: string, entityId: number) {
    try {
      return await this.auditLogRepository.findByEntity(entityType, entityId);
    } catch (error) {
      console.error('Failed to get logs by entity:', error);
      throw error;
    }
  }

  /**
   * Get count of audit logs (for testing)
   */
  async getLogCount(filters?: AuditLogFilters): Promise<number> {
    try {
      return await this.auditLogRepository.count(filters);
    } catch (error) {
      console.error('Failed to get log count:', error);
      throw error;
    }
  }
}

export const auditService = new AuditService();
