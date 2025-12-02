import prisma from '../lib/prisma';
import bcrypt from 'bcrypt';
import { UserRole, Ala } from '@prisma/client';

export interface CreateUserDTO {
  rg: string;
  cpf: string;
  password: string;
  name: string;
  matricula: string;
  role?: UserRole;
  ala: Ala;
}

export interface UpdateUserRoleDTO {
  role: UserRole;
}

// Simple in-memory cache for user lookups
const userCache = new Map<string, { user: any; timestamp: number }>();
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

// Super admin RG constant
const SUPER_ADMIN_RG = '54444';

export class UserService {
  /**
   * Check if RG is super admin (54444)
   * Implements Requirements 3.1
   */
  isSuperAdmin(rg: string): boolean {
    return rg === SUPER_ADMIN_RG;
  }

  /**
   * Assign role based on RG
   * Implements Requirements 3.1, 3.4, 4.1
   */
  private assignRoleBasedOnRG(rg: string, providedRole?: UserRole): UserRole {
    // Super admin (RG 54444) gets SUPERADMIN role
    if (this.isSuperAdmin(rg)) {
      return UserRole.SUPERADMIN;
    }

    // If a role is explicitly provided, use it
    if (providedRole) {
      return providedRole;
    }

    // Default to USER role
    return UserRole.USER;
  }

  /**
   * Get user by RG with cache
   * Implements Requirements 3.1, 3.4, 4.1
   */
  async getUserByRG(rg: string) {
    // Check cache first
    const cached = userCache.get(rg);
    if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
      return cached.user;
    }

    // Fetch from database
    const user = await prisma.user.findUnique({
      where: { rg },
      select: {
        id: true,
        rg: true,
        name: true,
        matricula: true,
        role: true,
        ala: true,
        isFirstLogin: true,
        isLocked: true,
        lockedUntil: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    // Update cache
    if (user) {
      userCache.set(rg, { user, timestamp: Date.now() });
    }

    return user;
  }

  /**
   * Clear cache for a specific RG
   */
  private clearCache(rg: string) {
    userCache.delete(rg);
  }

  /**
   * Get user by ID
   */
  async getUserById(id: number) {
    return await prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        rg: true,
        name: true,
        matricula: true,
        role: true,
        ala: true,
        isFirstLogin: true,
        isLocked: true,
        lockedUntil: true,
        createdAt: true,
        updatedAt: true,
      },
    });
  }

  /**
   * Get all users (admin only)
   */
  async getAllUsers() {
    return await prisma.user.findMany({
      select: {
        id: true,
        rg: true,
        name: true,
        matricula: true,
        role: true,
        ala: true,
        isFirstLogin: true,
        isLocked: true,
        lockedUntil: true,
        createdAt: true,
        updatedAt: true,
      },
      orderBy: {
        name: 'asc',
      },
    });
  }

  /**
   * Get users by ala
   */
  async getUsersByAla(ala: Ala) {
    return await prisma.user.findMany({
      where: { ala },
      select: {
        id: true,
        rg: true,
        name: true,
        matricula: true,
        role: true,
        ala: true,
        isFirstLogin: true,
        isLocked: true,
        lockedUntil: true,
        createdAt: true,
        updatedAt: true,
      },
      orderBy: {
        name: 'asc',
      },
    });
  }

  /**
   * Create a new user with validation and automatic role assignment
   * Implements Requirements 3.1, 3.4, 4.1
   */
  async createUser(data: CreateUserDTO) {
    // Validate input data
    if (!data.rg || !data.cpf || !data.password || !data.name || !data.matricula || !data.ala) {
      throw new Error('Todos os campos obrigatórios devem ser preenchidos');
    }

    // Validate RG format (numeric)
    if (!/^\d+$/.test(data.rg)) {
      throw new Error('RG deve conter apenas números');
    }

    // Validate CPF format (11 digits)
    if (!/^\d{11}$/.test(data.cpf)) {
      throw new Error('CPF deve conter 11 dígitos');
    }

    // Validate matricula format (numeric)
    if (!/^\d+$/.test(data.matricula)) {
      throw new Error('Matrícula deve conter apenas números');
    }

    const SALT_ROUNDS = 12;
    const passwordHash = await bcrypt.hash(data.password, SALT_ROUNDS);

    // Encrypt CPF (for now, just store it - in production, use proper encryption)
    const cpfEncrypted = data.cpf;

    // Assign role based on RG
    const role = this.assignRoleBasedOnRG(data.rg, data.role);

    const user = await prisma.user.create({
      data: {
        rg: data.rg,
        cpfEncrypted,
        passwordHash,
        name: data.name,
        matricula: data.matricula,
        role,
        ala: data.ala,
      },
      select: {
        id: true,
        rg: true,
        name: true,
        matricula: true,
        role: true,
        ala: true,
        isFirstLogin: true,
        isLocked: true,
        lockedUntil: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    // Clear cache for this RG
    this.clearCache(data.rg);

    return user;
  }

  /**
   * Update user role (superadmin only)
   * Implements Requirements 5.2, 5.3, 5.4
   */
  async updateUserRole(userId: number, role: UserRole, updatedBy: number) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new Error('Usuário não encontrado');
    }

    const oldRole = user.role;

    const updatedUser = await prisma.user.update({
      where: { id: userId },
      data: { role },
      select: {
        id: true,
        rg: true,
        name: true,
        matricula: true,
        role: true,
        ala: true,
        isFirstLogin: true,
        isLocked: true,
        lockedUntil: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    // Clear cache for this user's RG
    this.clearCache(user.rg);

    // Log the role change in audit log (Requirement 5.4)
    await prisma.auditLog.create({
      data: {
        userId: updatedBy,
        actionType: 'ROLE_CHANGE',
        entityType: 'USER',
        entityId: userId,
        description: `Role changed from ${oldRole} to ${role} for user ${user.name} (RG: ${user.rg})`,
        metadata: {
          targetUserId: userId,
          oldRole,
          newRole: role,
        },
      },
    });

    // Create notification for the affected user (Requirement 5.5)
    await prisma.notification.create({
      data: {
        userId: userId,
        message: `Sua função foi alterada de ${oldRole} para ${role}`,
        type: 'ROLE_CHANGED',
      },
    });

    return updatedUser;
  }

  /**
   * Promote user to escalante (admin role)
   * Implements Requirements 5.2
   */
  async promoteToEscalante(userId: number, promotedBy: number) {
    return await this.updateUserRole(userId, UserRole.ADMIN, promotedBy);
  }

  /**
   * Demote escalante to regular user
   * Implements Requirements 5.3
   */
  async demoteFromEscalante(userId: number, demotedBy: number) {
    return await this.updateUserRole(userId, UserRole.USER, demotedBy);
  }
}

export const userService = new UserService();
