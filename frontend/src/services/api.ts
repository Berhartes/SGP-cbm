/**
 * API Service Configuration
 * Configures Axios instance with interceptors for authentication and error handling
 * Requirements: 14.4
 */

import axios, { AxiosError, AxiosInstance, InternalAxiosRequestConfig } from 'axios';
import { config } from '../config/env';
import type {
  ApiError,
  User,
  LoginRequest,
  LoginResponse,
  ChangePasswordRequest,
  RecoverPasswordRequest,
  Permuta,
  CreatePermutaRequest,
  PermutaHistoryEntry,
  MonthStatus,
  AuditLog,
  AuditFilters,
  Notification,
} from '../types';

// Create axios instance with base configuration
const api: AxiosInstance = axios.create({
  baseURL: config.apiBaseUrl,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 10000, // 10 seconds
});

// Request interceptor to add JWT token
api.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const token = localStorage.getItem('auth_token');
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor for error handling and token refresh
api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<ApiError>) => {
    const originalRequest = error.config as InternalAxiosRequestConfig & { _retry?: boolean };

    if (error.response) {
      // Handle specific HTTP status codes
      switch (error.response.status) {
        case 401:
          // Unauthorized - attempt token refresh or redirect to login
          if (!originalRequest._retry) {
            originalRequest._retry = true;
            
            // Check if we have a token to refresh
            const token = localStorage.getItem('auth_token');
            if (token) {
              // For now, just clear and redirect
              // In the future, implement token refresh endpoint
              localStorage.removeItem('auth_token');
              window.location.href = '/login';
            }
          }
          break;
        case 403:
          // Forbidden - user doesn't have permission
          console.error('Access forbidden:', error.response.data);
          break;
        case 404:
          // Not found
          console.error('Resource not found:', error.response.data);
          break;
        case 500:
          // Server error
          console.error('Server error:', error.response.data);
          break;
        default:
          console.error('API error:', error.response.data);
      }
    } else if (error.request) {
      // Request was made but no response received
      console.error('Network error: No response from server');
    } else {
      // Something else happened
      console.error('Error:', error.message);
    }
    return Promise.reject(error);
  }
);

// ============================================================================
// Authentication API
// ============================================================================

export const authAPI = {
  /**
   * POST /api/auth/login - Authenticate user
   * Requirements: 1.1, 1.2
   */
  login: async (credentials: LoginRequest): Promise<LoginResponse> => {
    const response = await api.post<LoginResponse>('/auth/login', credentials);
    return response.data;
  },

  /**
   * POST /api/auth/logout - Invalidate session
   * Requirements: 1.4
   */
  logout: async (): Promise<{ message: string }> => {
    const response = await api.post<{ message: string }>('/auth/logout');
    return response.data;
  },

  /**
   * POST /api/auth/change-password - Change user password
   * Requirements: 2.2
   */
  changePassword: async (data: ChangePasswordRequest): Promise<{ message: string }> => {
    const response = await api.post<{ message: string }>('/auth/change-password', data);
    return response.data;
  },

  /**
   * POST /api/auth/recover-password - Recover password
   * Requirements: 2.4
   */
  recoverPassword: async (data: RecoverPasswordRequest): Promise<{ message: string; temporaryPassword: string }> => {
    const response = await api.post<{ message: string; temporaryPassword: string }>('/auth/recover-password', data);
    return response.data;
  },

  /**
   * GET /api/auth/me - Get current user
   * Requirements: 1.4
   */
  getCurrentUser: async (): Promise<User> => {
    const response = await api.get<User>('/auth/me');
    return response.data;
  },
};

// ============================================================================
// Users API
// ============================================================================

export const usersAPI = {
  /**
   * GET /api/users - List all users (admin only)
   * Requirements: 5.1
   */
  getAllUsers: async (): Promise<User[]> => {
    const response = await api.get<User[]>('/users');
    return response.data;
  },

  /**
   * GET /api/users/:id - Get specific user
   */
  getUserById: async (id: number): Promise<User> => {
    const response = await api.get<User>(`/users/${id}`);
    return response.data;
  },

  /**
   * POST /api/users - Create new user (admin only)
   * Requirements: 5.1
   */
  createUser: async (userData: {
    rg: string;
    cpf: string;
    password: string;
    name: string;
    matricula: string;
    ala: string;
    role?: string;
  }): Promise<User> => {
    const response = await api.post<User>('/users', userData);
    return response.data;
  },

  /**
   * PUT /api/users/:id/role - Update user role (superadmin only)
   * Requirements: 5.2, 5.3
   */
  updateUserRole: async (id: number, role: string): Promise<User> => {
    const response = await api.put<User>(`/users/${id}/role`, { role });
    return response.data;
  },

  /**
   * GET /api/users/ala/:ala - List users by ala
   */
  getUsersByAla: async (ala: string): Promise<User[]> => {
    const response = await api.get<User[]>(`/users/ala/${ala}`);
    return response.data;
  },
};

// ============================================================================
// Permutas API
// ============================================================================

export interface PermutaFilters {
  status?: string;
  requesterId?: number;
  substituteId?: number;
  dateOut?: string;
  dateIn?: string;
  year?: number;
  month?: number;
  scope?: 'minhas' | 'todas' | 'pendentes';
}

export const permutasAPI = {
  /**
   * POST /api/permutas - Create a new permuta
   * Requirements: 6.1, 6.3, 6.4
   */
  createPermuta: async (data: CreatePermutaRequest): Promise<Permuta> => {
    const response = await api.post<Permuta>('/permutas', data);
    return response.data;
  },

  /**
   * GET /api/permutas - List permutas with filters
   * Requirements: 7.1, 11.1, 11.2, 11.3, 11.4
   */
  getPermutas: async (filters?: PermutaFilters): Promise<Permuta[]> => {
    const response = await api.get<Permuta[]>('/permutas', { params: filters });
    return response.data;
  },

  /**
   * GET /api/permutas/:id - Get specific permuta
   * Requirements: 6.1
   */
  getPermutaById: async (id: number): Promise<Permuta> => {
    const response = await api.get<Permuta>(`/permutas/${id}`);
    return response.data;
  },

  /**
   * POST /api/permutas/:id/volunteer - Volunteer as substitute
   * Requirements: 7.1, 7.2
   */
  volunteerAsSubstitute: async (id: number): Promise<Permuta> => {
    const response = await api.post<Permuta>(`/permutas/${id}/volunteer`);
    return response.data;
  },

  /**
   * POST /api/permutas/:id/sign - Upload signed document
   * Requirements: 8.1, 8.4
   */
  uploadSignedDocument: async (id: number, file: File): Promise<{ message: string; documentUrl: string }> => {
    const formData = new FormData();
    formData.append('document', file);

    const response = await api.post<{ message: string; documentUrl: string }>(
      `/permutas/${id}/sign`,
      formData,
      {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      }
    );
    return response.data;
  },

  /**
   * POST /api/permutas/:id/homologate - Homologate permuta (escalante only)
   * Requirements: 9.2
   */
  homologatePermuta: async (id: number): Promise<Permuta> => {
    const response = await api.post<Permuta>(`/permutas/${id}/homologate`);
    return response.data;
  },

  /**
   * GET /api/permutas/:id/history - Get permuta history
   * Requirements: 13.1
   */
  getPermutaHistory: async (id: number): Promise<PermutaHistoryEntry[]> => {
    const response = await api.get<PermutaHistoryEntry[]>(`/permutas/${id}/history`);
    return response.data;
  },

  /**
   * GET /api/permutas/:id/document - Download PDF document
   * Requirements: 8.1
   */
  downloadDocument: async (id: number): Promise<Blob> => {
    const response = await api.get(`/permutas/${id}/document`, {
      responseType: 'blob',
    });
    return response.data;
  },
};

// ============================================================================
// Calendar API
// ============================================================================

export interface CalendarMonth {
  monthStatus: MonthStatus;
  dates: Array<{
    date: string;
    ala: number;
    dayOfWeek: number;
  }>;
}

export interface ServiceDatesResponse {
  userId: number;
  startDate: string;
  endDate: string;
  dates: string[];
}

export const calendarAPI = {
  /**
   * GET /api/calendar/:year/:month - Get month status and dates
   * Requirements: 10.1, 15.1
   */
  getCalendarMonth: async (year: number, month: number): Promise<CalendarMonth> => {
    const response = await api.get<CalendarMonth>(`/calendar/${year}/${month}`);
    return response.data;
  },

  /**
   * PUT /api/calendar/:year/:month/status - Lock/unlock month (escalante only)
   * Requirements: 10.2, 10.3
   */
  updateMonthStatus: async (year: number, month: number, status: 'open' | 'locked'): Promise<MonthStatus> => {
    const response = await api.put<MonthStatus>(`/calendar/${year}/${month}/status`, { status });
    return response.data;
  },

  /**
   * GET /api/calendar/ala/:date - Calculate ala for specific date
   * Requirements: 15.1
   */
  getAlaForDate: async (date: string): Promise<{ date: string; ala: number }> => {
    const response = await api.get<{ date: string; ala: number }>(`/calendar/ala/${date}`);
    return response.data;
  },

  /**
   * GET /api/calendar/user/:userId/dates - Get service dates for user
   * Requirements: 15.1
   */
  getServiceDatesForUser: async (
    userId: number,
    startDate: string,
    endDate: string
  ): Promise<ServiceDatesResponse> => {
    const response = await api.get<ServiceDatesResponse>(`/calendar/user/${userId}/dates`, {
      params: { startDate, endDate },
    });
    return response.data;
  },
};

// ============================================================================
// Audit API
// ============================================================================

export interface AuditLogsResponse {
  logs: AuditLog[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface AuditQueryParams extends AuditFilters {
  page?: number;
  pageSize?: number;
}

export const auditAPI = {
  /**
   * GET /api/audit - List audit logs (admin only)
   * Requirements: 12.5
   */
  getAuditLogs: async (params?: AuditQueryParams): Promise<AuditLogsResponse> => {
    const response = await api.get<AuditLogsResponse>('/audit', { params });
    return response.data;
  },
};

// ============================================================================
// Notifications API
// ============================================================================

export interface NotificationsResponse {
  notifications: Notification[];
  unreadCount: number;
}

export const notificationsAPI = {
  /**
   * GET /api/notifications - Get notifications for the current user
   * Requirements: 16.1
   */
  getNotifications: async (unreadOnly?: boolean): Promise<NotificationsResponse> => {
    const response = await api.get<NotificationsResponse>('/notifications', {
      params: { unreadOnly },
    });
    return response.data;
  },

  /**
   * PUT /api/notifications/:id/read - Mark notification as read
   * Requirements: 16.1
   */
  markAsRead: async (id: number): Promise<Notification> => {
    const response = await api.put<Notification>(`/notifications/${id}/read`);
    return response.data;
  },

  /**
   * PUT /api/notifications/read-all - Mark all notifications as read
   * Requirements: 16.1
   */
  markAllAsRead: async (): Promise<{ message: string; count: number }> => {
    const response = await api.put<{ message: string; count: number }>('/notifications/read-all');
    return response.data;
  },
};

// Export the axios instance for custom requests
export default api;
