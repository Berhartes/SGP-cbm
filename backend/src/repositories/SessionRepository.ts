import { PrismaClient, Session, Prisma } from '@prisma/client';
import { NotFoundError, DatabaseError } from './errors';

export interface CreateSessionData {
  userId: number;
  token: string;
  ipAddress?: string;
  userAgent?: string;
  expiresAt: Date;
}

export class SessionRepository {
  constructor(private prisma: PrismaClient) {}

  /**
   * Create a new session
   */
  async create(data: CreateSessionData): Promise<Session> {
    try {
      return await this.prisma.session.create({
        data: {
          userId: data.userId,
          token: data.token,
          ipAddress: data.ipAddress,
          userAgent: data.userAgent,
          expiresAt: data.expiresAt,
        },
      });
    } catch (error) {
      throw new DatabaseError('Failed to create session', error);
    }
  }

  /**
   * Find session by token
   */
  async findByToken(token: string): Promise<Session | null> {
    try {
      return await this.prisma.session.findUnique({
        where: { token },
      });
    } catch (error) {
      throw new DatabaseError('Failed to find session by token', error);
    }
  }

  /**
   * Find session by token with user
   */
  async findByTokenWithUser(token: string) {
    try {
      return await this.prisma.session.findUnique({
        where: { token },
        include: {
          user: true,
        },
      });
    } catch (error) {
      throw new DatabaseError('Failed to find session with user', error);
    }
  }

  /**
   * Find all sessions for a user
   */
  async findByUserId(userId: number): Promise<Session[]> {
    try {
      return await this.prisma.session.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
      });
    } catch (error) {
      throw new DatabaseError('Failed to find sessions by user ID', error);
    }
  }

  /**
   * Find active sessions for a user (not expired)
   */
  async findActiveByUserId(userId: number): Promise<Session[]> {
    try {
      return await this.prisma.session.findMany({
        where: {
          userId,
          expiresAt: {
            gt: new Date(),
          },
        },
        orderBy: { createdAt: 'desc' },
      });
    } catch (error) {
      throw new DatabaseError('Failed to find active sessions', error);
    }
  }

  /**
   * Delete session by token
   */
  async deleteByToken(token: string): Promise<void> {
    try {
      await this.prisma.session.delete({
        where: { token },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2025') {
          throw new NotFoundError('Session', token);
        }
      }
      throw new DatabaseError('Failed to delete session', error);
    }
  }

  /**
   * Delete all sessions for a user
   */
  async deleteByUserId(userId: number): Promise<number> {
    try {
      const result = await this.prisma.session.deleteMany({
        where: { userId },
      });
      return result.count;
    } catch (error) {
      throw new DatabaseError('Failed to delete sessions by user ID', error);
    }
  }

  /**
   * Delete expired sessions
   */
  async deleteExpired(): Promise<number> {
    try {
      const result = await this.prisma.session.deleteMany({
        where: {
          expiresAt: {
            lt: new Date(),
          },
        },
      });
      return result.count;
    } catch (error) {
      throw new DatabaseError('Failed to delete expired sessions', error);
    }
  }

  /**
   * Update session expiration
   */
  async updateExpiration(token: string, expiresAt: Date): Promise<Session> {
    try {
      return await this.prisma.session.update({
        where: { token },
        data: { expiresAt },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2025') {
          throw new NotFoundError('Session', token);
        }
      }
      throw new DatabaseError('Failed to update session expiration', error);
    }
  }

  /**
   * Check if session is valid (exists and not expired)
   */
  async isValid(token: string): Promise<boolean> {
    try {
      const session = await this.prisma.session.findUnique({
        where: { token },
      });

      if (!session) {
        return false;
      }

      return session.expiresAt > new Date();
    } catch (error) {
      throw new DatabaseError('Failed to check session validity', error);
    }
  }

  /**
   * Count active sessions for a user
   */
  async countActiveByUserId(userId: number): Promise<number> {
    try {
      return await this.prisma.session.count({
        where: {
          userId,
          expiresAt: {
            gt: new Date(),
          },
        },
      });
    } catch (error) {
      throw new DatabaseError('Failed to count active sessions', error);
    }
  }
}
