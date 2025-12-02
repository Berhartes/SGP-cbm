import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { UserRepository } from '../repositories/UserRepository';
import { SessionRepository } from '../repositories/SessionRepository';
import { AuditLogRepository } from '../repositories/AuditLogRepository';
import prisma from '../lib/prisma';
import crypto from 'crypto';

const SALT_ROUNDS = 12;
const SESSION_EXPIRATION_HOURS = 8;
const LOCKOUT_DURATION_MINUTES = 15;
const MAX_FAILED_ATTEMPTS = 3;
const MIN_PASSWORD_LENGTH = 8;

export interface AuthResult {
  success: boolean;
  user?: {
    id: number;
    rg: string;
    name: string;
    matricula: string;
    role: string;
    ala: string;
    isFirstLogin: boolean;
  };
  token?: string;
  message?: string;
}

export interface PasswordChangeResult {
  success: boolean;
  message: string;
}

export interface PasswordRecoveryResult {
  success: boolean;
  message: string;
  temporaryPassword?: string;
}

export class AuthService {
  private userRepository: UserRepository;
  private sessionRepository: SessionRepository;
  private auditLogRepository: AuditLogRepository;

  constructor() {
    this.userRepository = new UserRepository(prisma);
    this.sessionRepository = new SessionRepository(prisma);
    this.auditLogRepository = new AuditLogRepository(prisma);
  }

  /**
   * Authenticate user with RG and password
   * Implements Requirements 1.1, 1.2, 1.3
   */
  async authenticate(
    rg: string,
    password: string,
    ipAddress?: string,
    userAgent?: string
  ): Promise<AuthResult> {
    try {
      // Find user by RG
      const user = await this.userRepository.findByRG(rg);

      if (!user) {
        // Log failed login attempt
        await this.auditLogRepository.create({
          actionType: 'LOGIN_FAILED',
          description: `Failed login attempt for RG: ${rg} - User not found`,
          ipAddress,
        });

        return {
          success: false,
          message: 'RG ou senha incorretos',
        };
      }

      // Check if account is locked
      if (await this.isAccountLocked(user.id)) {
        await this.auditLogRepository.create({
          userId: user.id,
          actionType: 'LOGIN_FAILED',
          description: `Login attempt on locked account for user ${user.name} (RG: ${rg})`,
          ipAddress,
        });

        return {
          success: false,
          message: 'Conta bloqueada por 15 minutos devido a múltiplas tentativas falhas',
        };
      }

      // Verify password
      const passwordMatch = await bcrypt.compare(password, user.passwordHash);

      if (!passwordMatch) {
        // Increment failed login attempts
        await this.userRepository.incrementFailedLoginAttempts(user.id);

        // Check if we need to lock the account
        const updatedUser = await this.userRepository.findById(user.id);
        if (updatedUser && updatedUser.failedLoginAttempts >= MAX_FAILED_ATTEMPTS) {
          await this.lockAccount(user.id, LOCKOUT_DURATION_MINUTES);
        }

        await this.auditLogRepository.create({
          userId: user.id,
          actionType: 'LOGIN_FAILED',
          description: `Failed login attempt for user ${user.name} (RG: ${rg}) - Invalid password`,
          ipAddress,
        });

        return {
          success: false,
          message: 'RG ou senha incorretos',
        };
      }

      // Reset failed login attempts on successful login
      await this.userRepository.resetFailedLoginAttempts(user.id);

      // Create session token
      const token = await this.createSession(user.id, ipAddress, userAgent);

      // Log successful login
      await this.auditLogRepository.create({
        userId: user.id,
        actionType: 'LOGIN_SUCCESS',
        description: `User ${user.name} (RG: ${rg}) logged in successfully`,
        ipAddress,
        metadata: {
          userAgent,
        },
      });

      return {
        success: true,
        user: {
          id: user.id,
          rg: user.rg,
          name: user.name,
          matricula: user.matricula,
          role: user.role,
          ala: user.ala,
          isFirstLogin: user.isFirstLogin,
        },
        token,
      };
    } catch (error) {
      console.error('Authentication error:', error);
      return {
        success: false,
        message: 'Erro ao autenticar usuário',
      };
    }
  }

  /**
   * Create a new session token for a user
   * Implements Requirements 1.4
   */
  async createSession(
    userId: number,
    ipAddress?: string,
    userAgent?: string
  ): Promise<string> {
    // Get user data to include in token
    const user = await this.userRepository.findById(userId);
    if (!user) {
      throw new Error('User not found');
    }

    // Generate JWT token
    const jwtSecret = process.env.JWT_SECRET || 'default-secret-key';
    const expiresAt = new Date();
    expiresAt.setHours(expiresAt.getHours() + SESSION_EXPIRATION_HOURS);

    const token = jwt.sign(
      {
        id: userId,
        rg: user.rg,
        role: user.role,
        exp: Math.floor(expiresAt.getTime() / 1000),
      },
      jwtSecret
    );

    // Store session in database
    await this.sessionRepository.create({
      userId,
      token,
      ipAddress,
      userAgent,
      expiresAt,
    });

    return token;
  }

  /**
   * Validate session token and return user
   * Implements Requirements 1.4, 1.5
   */
  async validateSession(token: string): Promise<{ valid: boolean; user?: any }> {
    try {
      // Verify JWT token
      const jwtSecret = process.env.JWT_SECRET || 'default-secret-key';
      const decoded = jwt.verify(token, jwtSecret) as { userId: number; exp: number };

      // Check if session exists in database
      const session = await this.sessionRepository.findByTokenWithUser(token);

      if (!session) {
        return { valid: false };
      }

      // Check if session is expired
      if (session.expiresAt < new Date()) {
        return { valid: false };
      }

      return {
        valid: true,
        user: {
          id: session.user.id,
          rg: session.user.rg,
          name: session.user.name,
          matricula: session.user.matricula,
          role: session.user.role,
          ala: session.user.ala,
          isFirstLogin: session.user.isFirstLogin,
        },
      };
    } catch (error) {
      return { valid: false };
    }
  }

  /**
   * Change user password
   * Implements Requirements 2.2, 2.3, 2.5
   */
  async changePassword(
    userId: number,
    currentPassword: string,
    newPassword: string
  ): Promise<PasswordChangeResult> {
    try {
      // Get user
      const user = await this.userRepository.findById(userId);

      if (!user) {
        return {
          success: false,
          message: 'Usuário não encontrado',
        };
      }

      // Verify current password
      const passwordMatch = await bcrypt.compare(currentPassword, user.passwordHash);

      if (!passwordMatch) {
        return {
          success: false,
          message: 'Senha atual incorreta',
        };
      }

      // Validate new password strength
      const validation = this.validatePasswordStrength(newPassword);
      if (!validation.valid) {
        return {
          success: false,
          message: validation.message || 'Senha não atende aos requisitos',
        };
      }

      // Hash new password
      const passwordHash = await bcrypt.hash(newPassword, SALT_ROUNDS);

      // Update password and mark as not first login
      await this.userRepository.update(userId, {
        passwordHash,
        isFirstLogin: false,
      });

      // Invalidate all existing sessions (Requirement 2.5)
      await this.sessionRepository.deleteByUserId(userId);

      // Log password change
      await this.auditLogRepository.create({
        userId,
        actionType: 'PASSWORD_CHANGE',
        description: `User ${user.name} (RG: ${user.rg}) changed their password`,
      });

      return {
        success: true,
        message: 'Senha alterada com sucesso',
      };
    } catch (error) {
      console.error('Password change error:', error);
      return {
        success: false,
        message: 'Erro ao alterar senha',
      };
    }
  }

  /**
   * Validate password strength
   * Implements Requirements 2.2
   */
  validatePasswordStrength(password: string): { valid: boolean; message?: string } {
    if (password.length < MIN_PASSWORD_LENGTH) {
      return {
        valid: false,
        message: `A senha deve ter pelo menos ${MIN_PASSWORD_LENGTH} caracteres`,
      };
    }

    // Check for at least one letter
    if (!/[a-zA-Z]/.test(password)) {
      return {
        valid: false,
        message: 'A senha deve conter pelo menos uma letra',
      };
    }

    // Check for at least one number
    if (!/[0-9]/.test(password)) {
      return {
        valid: false,
        message: 'A senha deve conter pelo menos um número',
      };
    }

    return { valid: true };
  }

  /**
   * Recover password with RG, CPF, and matricula verification
   * Implements Requirements 2.4
   */
  async recoverPassword(
    rg: string,
    cpf: string,
    matricula: string
  ): Promise<PasswordRecoveryResult> {
    try {
      // Find user by RG
      const user = await this.userRepository.findByRG(rg);

      if (!user) {
        return {
          success: false,
          message: 'Dados não conferem',
        };
      }

      // Verify CPF and matricula
      // Note: In production, CPF should be encrypted, so we'd need to decrypt or compare hashes
      if (user.cpfEncrypted !== cpf || user.matricula !== matricula) {
        await this.auditLogRepository.create({
          userId: user.id,
          actionType: 'PASSWORD_RECOVERY_FAILED',
          description: `Failed password recovery attempt for user ${user.name} (RG: ${rg})`,
        });

        return {
          success: false,
          message: 'Dados não conferem',
        };
      }

      // Generate temporary password
      const temporaryPassword = this.generateTemporaryPassword();

      // Hash and update password
      const passwordHash = await bcrypt.hash(temporaryPassword, SALT_ROUNDS);
      await this.userRepository.update(user.id, {
        passwordHash,
        isFirstLogin: true, // Force password change on next login
      });

      // Invalidate all existing sessions
      await this.sessionRepository.deleteByUserId(user.id);

      // Log password recovery
      await this.auditLogRepository.create({
        userId: user.id,
        actionType: 'PASSWORD_RECOVERY',
        description: `Password recovery successful for user ${user.name} (RG: ${rg})`,
      });

      return {
        success: true,
        message: 'Senha temporária gerada com sucesso',
        temporaryPassword,
      };
    } catch (error) {
      console.error('Password recovery error:', error);
      return {
        success: false,
        message: 'Erro ao recuperar senha',
      };
    }
  }

  /**
   * Generate a temporary password
   */
  private generateTemporaryPassword(): string {
    // Generate a random 10-character password with letters and numbers
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
    let password = '';
    const randomBytes = crypto.randomBytes(10);

    for (let i = 0; i < 10; i++) {
      password += chars[randomBytes[i] % chars.length];
    }

    return password;
  }

  /**
   * Lock user account for specified duration
   * Implements Requirements 1.3
   */
  async lockAccount(userId: number, durationMinutes: number): Promise<void> {
    const lockedUntil = new Date();
    lockedUntil.setMinutes(lockedUntil.getMinutes() + durationMinutes);

    await this.userRepository.lockAccount(userId, lockedUntil);

    const user = await this.userRepository.findById(userId);
    if (user) {
      await this.auditLogRepository.create({
        userId,
        actionType: 'ACCOUNT_LOCKED',
        description: `Account locked for user ${user.name} (RG: ${user.rg}) due to ${MAX_FAILED_ATTEMPTS} failed login attempts`,
        metadata: {
          lockedUntil: lockedUntil.toISOString(),
          durationMinutes,
        },
      });
    }
  }

  /**
   * Check if account is currently locked
   * Implements Requirements 1.3
   */
  async isAccountLocked(userId: number): Promise<boolean> {
    const user = await this.userRepository.findById(userId);

    if (!user) {
      return false;
    }

    if (!user.isLocked) {
      return false;
    }

    // Check if lock has expired
    if (user.lockedUntil && user.lockedUntil < new Date()) {
      // Unlock account
      await this.userRepository.unlockAccount(userId);
      return false;
    }

    return true;
  }

  /**
   * Logout user by invalidating session
   */
  async logout(token: string, userId: number, ipAddress?: string): Promise<void> {
    try {
      await this.sessionRepository.deleteByToken(token);

      const user = await this.userRepository.findById(userId);
      if (user) {
        await this.auditLogRepository.create({
          userId,
          actionType: 'LOGOUT',
          description: `User ${user.name} (RG: ${user.rg}) logged out`,
          ipAddress,
        });
      }
    } catch (error) {
      console.error('Logout error:', error);
    }
  }
}

export const authService = new AuthService();
