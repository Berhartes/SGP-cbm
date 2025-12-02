/**
 * Type definitions for SGP Bombeiros Auth System
 * Based on the design document specifications
 */

export interface User {
  id: number;
  rg: string;
  name: string;
  matricula: string;
  role: 'superadmin' | 'admin' | 'user';
  ala: '1' | '2' | '3' | '4' | 'expediente';
  isFirstLogin: boolean;
  isLocked: boolean;
  lockedUntil?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface ExpedienteConfig {
  id: number;
  weekdaysPerWeek: 3 | 4;
  servicesPerMonth: 1 | 2;
  activeWeekdays: number[]; // 1=Monday, 2=Tuesday, etc.
  createdAt: Date;
  updatedAt: Date;
}

export interface ExpedienteService {
  id: number;
  userId: number;
  serviceDate: Date;
  year: number;
  month: number;
  isCompleted: boolean;
  createdAt: Date;
}

export type PermutaStatus =
  | 'Pendente de Substituto'
  | 'Aguardando Assinatura Solicitante'
  | 'Aguardando Assinatura Substituto'
  | 'Aguardando Homologação'
  | 'Homologado'
  | 'Cancelado';

export type PermutaType = 'servico_24h' | 'expediente';

export interface Permuta {
  id: number;
  requesterId: number;
  requesterName: string;
  substituteId?: number;
  substituteName?: string;
  dateOut: Date;
  dateIn: Date;
  permutaType: PermutaType;
  status: PermutaStatus;
  documentUrl?: string;
  homologatedBy?: number;
  homologatedAt?: Date;
  history: PermutaHistoryEntry[];
  createdAt: Date;
  updatedAt: Date;
}

export interface PermutaHistoryEntry {
  id: number;
  permutaId: number;
  actorId: number;
  actorName: string;
  action: string;
  description?: string;
  createdAt: Date;
}

export interface AuditLog {
  id: number;
  userId?: number;
  userName?: string;
  actionType: string;
  entityType?: string;
  entityId?: number;
  description: string;
  ipAddress?: string;
  metadata?: Record<string, unknown>;
  createdAt: Date;
}

export type NotificationType =
  | 'permuta_created'
  | 'substitute_assigned'
  | 'signature_required'
  | 'homologated'
  | 'role_changed';

export interface Notification {
  id: number;
  userId: number;
  message: string;
  type: NotificationType;
  isRead: boolean;
  relatedPermutaId?: number;
  createdAt: Date;
}

// DTOs for API requests
export interface LoginRequest {
  rg: string;
  password: string;
}

export interface LoginResponse {
  user: User;
  token: string;
}

export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
}

export interface RecoverPasswordRequest {
  rg: string;
  cpf: string;
  matricula: string;
}

export interface CreatePermutaRequest {
  dateOut: string;
  dateIn: string;
  permutaType: PermutaType;
  substituteId?: number;
}

export interface VolunteerRequest {
  permutaId: number;
}

export interface UpdateMonthStatusRequest {
  year: number;
  month: number;
  status: 'open' | 'locked';
}

export interface MonthStatus {
  year: number;
  month: number;
  status: 'open' | 'locked';
  lockedBy?: number;
  lockedAt?: Date;
}

export interface CalendarDate {
  date: string;
  ala: number | 'expediente';
  isUserAla: boolean;
  hasPermuta: boolean;
}

export interface FilterOptions {
  scope: 'minhas' | 'geral';
  date?: string;
  month?: string;
  status?: PermutaStatus;
}

export interface AuditFilters {
  startDate?: Date;
  endDate?: Date;
  userId?: number;
  actionType?: string;
  entityType?: string;
}

// API Error Response
export interface ApiError {
  message: string;
  errors?: Record<string, string[]>;
}
