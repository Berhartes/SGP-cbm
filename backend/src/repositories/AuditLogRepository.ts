import { PrismaClient, AuditLog, Prisma } from '@prisma/client';
import { DatabaseError } from './errors';

export interface CreateAuditLogData {
  userId?: number;
  actionType: string;
  entityType?: string;
  entityId?: number;
  description: string;
  ipAddress?: string;
  metadata?: Record<string, any>;
}

export interface AuditLogFilters {
  userId?: number;
  actionType?: string;
  entityType?: string;
  entityId?: number;
  startDate?: Date;
  endDate?: Date;
}

export interface AuditLogWithUser extends AuditLog {
  user?: {
    id: number;
    name: string;
    rg: string;
  } | null;
}

export class AuditLogRepository {
  constructor(private prisma: PrismaClient) {}

  /**
   * Create a new audit log entry
   */
  async create(data: CreateAuditLogData): Promise<AuditLog> {
    try {
      return await this.prisma.auditLog.create({
        data: {
          userId: data.userId,
          actionType: data.actionType,
          entityType: data.entityType,
          entityId: data.entityId,
          description: data.description,
          ipAddress: data.ipAddress,
          metadata: data.metadata ? (data.metadata as Prisma.InputJsonValue) : undefined,
        },
      });
    } catch (error) {
      throw new DatabaseError('Failed to create audit log', error);
    }
  }

  /**
   * Find audit log by ID
   */
  async findById(id: number): Promise<AuditLog | null> {
    try {
      return await this.prisma.auditLog.findUnique({
        where: { id },
      });
    } catch (error) {
      throw new DatabaseError('Failed to find audit log by ID', error);
    }
  }

  /**
   * Find audit logs by user ID
   */
  async findByUserId(userId: number, limit?: number): Promise<AuditLogWithUser[]> {
    try {
      return await this.prisma.auditLog.findMany({
        where: { userId },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              rg: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        take: limit,
      }) as AuditLogWithUser[];
    } catch (error) {
      throw new DatabaseError('Failed to find audit logs by user ID', error);
    }
  }

  /**
   * Find audit logs by action type
   */
  async findByActionType(actionType: string, limit?: number): Promise<AuditLogWithUser[]> {
    try {
      return await this.prisma.auditLog.findMany({
        where: { actionType },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              rg: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        take: limit,
      }) as AuditLogWithUser[];
    } catch (error) {
      throw new DatabaseError('Failed to find audit logs by action type', error);
    }
  }

  /**
   * Find audit logs by entity
   */
  async findByEntity(entityType: string, entityId: number): Promise<AuditLogWithUser[]> {
    try {
      return await this.prisma.auditLog.findMany({
        where: {
          entityType,
          entityId,
        },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              rg: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      }) as AuditLogWithUser[];
    } catch (error) {
      throw new DatabaseError('Failed to find audit logs by entity', error);
    }
  }

  /**
   * Find audit logs with filters
   */
  async findWithFilters(filters: AuditLogFilters, limit?: number): Promise<AuditLogWithUser[]> {
    try {
      const where: Prisma.AuditLogWhereInput = {};

      if (filters.userId) {
        where.userId = filters.userId;
      }

      if (filters.actionType) {
        where.actionType = filters.actionType;
      }

      if (filters.entityType) {
        where.entityType = filters.entityType;
      }

      if (filters.entityId) {
        where.entityId = filters.entityId;
      }

      if (filters.startDate || filters.endDate) {
        where.createdAt = {};
        if (filters.startDate) {
          where.createdAt.gte = filters.startDate;
        }
        if (filters.endDate) {
          where.createdAt.lte = filters.endDate;
        }
      }

      return await this.prisma.auditLog.findMany({
        where,
        include: {
          user: {
            select: {
              id: true,
              name: true,
              rg: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        take: limit,
      }) as AuditLogWithUser[];
    } catch (error) {
      throw new DatabaseError('Failed to find audit logs with filters', error);
    }
  }

  /**
   * Get all audit logs (with pagination)
   */
  async findAll(skip?: number, take?: number): Promise<AuditLogWithUser[]> {
    try {
      return await this.prisma.auditLog.findMany({
        include: {
          user: {
            select: {
              id: true,
              name: true,
              rg: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take,
      }) as AuditLogWithUser[];
    } catch (error) {
      throw new DatabaseError('Failed to find all audit logs', error);
    }
  }

  /**
   * Count audit logs
   */
  async count(filters?: AuditLogFilters): Promise<number> {
    try {
      const where: Prisma.AuditLogWhereInput = {};

      if (filters) {
        if (filters.userId) {
          where.userId = filters.userId;
        }
        if (filters.actionType) {
          where.actionType = filters.actionType;
        }
        if (filters.entityType) {
          where.entityType = filters.entityType;
        }
        if (filters.entityId) {
          where.entityId = filters.entityId;
        }
        if (filters.startDate || filters.endDate) {
          where.createdAt = {};
          if (filters.startDate) {
            where.createdAt.gte = filters.startDate;
          }
          if (filters.endDate) {
            where.createdAt.lte = filters.endDate;
          }
        }
      }

      return await this.prisma.auditLog.count({ where });
    } catch (error) {
      throw new DatabaseError('Failed to count audit logs', error);
    }
  }

  /**
   * Get recent audit logs
   */
  async findRecent(limit: number = 100): Promise<AuditLogWithUser[]> {
    try {
      return await this.prisma.auditLog.findMany({
        include: {
          user: {
            select: {
              id: true,
              name: true,
              rg: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        take: limit,
      }) as AuditLogWithUser[];
    } catch (error) {
      throw new DatabaseError('Failed to find recent audit logs', error);
    }
  }

  /**
   * Delete old audit logs (for cleanup)
   */
  async deleteOlderThan(date: Date): Promise<number> {
    try {
      const result = await this.prisma.auditLog.deleteMany({
        where: {
          createdAt: {
            lt: date,
          },
        },
      });
      return result.count;
    } catch (error) {
      throw new DatabaseError('Failed to delete old audit logs', error);
    }
  }
}
