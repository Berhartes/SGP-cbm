import { PrismaClient, User, UserRole, Ala, Prisma } from '@prisma/client';
import { NotFoundError, DuplicateError, DatabaseError } from './errors';

export interface CreateUserData {
  rg: string;
  cpfEncrypted: string;
  passwordHash: string;
  name: string;
  matricula: string;
  role?: UserRole;
  ala: Ala;
}

export interface UpdateUserData {
  name?: string;
  role?: UserRole;
  ala?: Ala;
  passwordHash?: string;
  isFirstLogin?: boolean;
  isLocked?: boolean;
  lockedUntil?: Date | null;
  failedLoginAttempts?: number;
}

export class UserRepository {
  constructor(private prisma: PrismaClient) {}

  /**
   * Create a new user
   */
  async create(data: CreateUserData): Promise<User> {
    try {
      return await this.prisma.user.create({
        data: {
          rg: data.rg,
          cpfEncrypted: data.cpfEncrypted,
          passwordHash: data.passwordHash,
          name: data.name,
          matricula: data.matricula,
          role: data.role || UserRole.USER,
          ala: data.ala,
        },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2002') {
          const target = (error.meta?.target as string[]) || [];
          const field = target[0] || 'field';
          throw new DuplicateError('User', field, data[field as keyof CreateUserData] as string);
        }
      }
      throw new DatabaseError('Failed to create user', error);
    }
  }

  /**
   * Find user by ID
   */
  async findById(id: number): Promise<User | null> {
    try {
      return await this.prisma.user.findUnique({
        where: { id },
      });
    } catch (error) {
      throw new DatabaseError('Failed to find user by ID', error);
    }
  }

  /**
   * Find user by RG
   */
  async findByRG(rg: string): Promise<User | null> {
    try {
      return await this.prisma.user.findUnique({
        where: { rg },
      });
    } catch (error) {
      throw new DatabaseError('Failed to find user by RG', error);
    }
  }

  /**
   * Find user by matricula
   */
  async findByMatricula(matricula: string): Promise<User | null> {
    try {
      return await this.prisma.user.findUnique({
        where: { matricula },
      });
    } catch (error) {
      throw new DatabaseError('Failed to find user by matricula', error);
    }
  }

  /**
   * Find all users by ala
   */
  async findByAla(ala: Ala): Promise<User[]> {
    try {
      return await this.prisma.user.findMany({
        where: { ala },
        orderBy: { name: 'asc' },
      });
    } catch (error) {
      throw new DatabaseError('Failed to find users by ala', error);
    }
  }

  /**
   * Find all users by role
   */
  async findByRole(role: UserRole): Promise<User[]> {
    try {
      return await this.prisma.user.findMany({
        where: { role },
        orderBy: { name: 'asc' },
      });
    } catch (error) {
      throw new DatabaseError('Failed to find users by role', error);
    }
  }

  /**
   * Get all users
   */
  async findAll(): Promise<User[]> {
    try {
      return await this.prisma.user.findMany({
        orderBy: { name: 'asc' },
      });
    } catch (error) {
      throw new DatabaseError('Failed to find all users', error);
    }
  }

  /**
   * Update user
   */
  async update(id: number, data: UpdateUserData): Promise<User> {
    try {
      return await this.prisma.user.update({
        where: { id },
        data,
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2025') {
          throw new NotFoundError('User', id);
        }
      }
      throw new DatabaseError('Failed to update user', error);
    }
  }

  /**
   * Delete user
   */
  async delete(id: number): Promise<void> {
    try {
      await this.prisma.user.delete({
        where: { id },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2025') {
          throw new NotFoundError('User', id);
        }
      }
      throw new DatabaseError('Failed to delete user', error);
    }
  }

  /**
   * Increment failed login attempts
   */
  async incrementFailedLoginAttempts(id: number): Promise<User> {
    try {
      return await this.prisma.user.update({
        where: { id },
        data: {
          failedLoginAttempts: {
            increment: 1,
          },
        },
      });
    } catch (error) {
      throw new DatabaseError('Failed to increment failed login attempts', error);
    }
  }

  /**
   * Reset failed login attempts
   */
  async resetFailedLoginAttempts(id: number): Promise<User> {
    try {
      return await this.prisma.user.update({
        where: { id },
        data: {
          failedLoginAttempts: 0,
        },
      });
    } catch (error) {
      throw new DatabaseError('Failed to reset failed login attempts', error);
    }
  }

  /**
   * Lock user account
   */
  async lockAccount(id: number, until: Date): Promise<User> {
    try {
      return await this.prisma.user.update({
        where: { id },
        data: {
          isLocked: true,
          lockedUntil: until,
        },
      });
    } catch (error) {
      throw new DatabaseError('Failed to lock user account', error);
    }
  }

  /**
   * Unlock user account
   */
  async unlockAccount(id: number): Promise<User> {
    try {
      return await this.prisma.user.update({
        where: { id },
        data: {
          isLocked: false,
          lockedUntil: null,
          failedLoginAttempts: 0,
        },
      });
    } catch (error) {
      throw new DatabaseError('Failed to unlock user account', error);
    }
  }
}
