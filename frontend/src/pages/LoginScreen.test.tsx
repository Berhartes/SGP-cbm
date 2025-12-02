/**
 * E2E Tests for LoginScreen Component
 * Requirements: 1.1, 1.2
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { LoginScreen } from './LoginScreen';
import { AuthProvider } from '../contexts/AuthContext';
import { authAPI } from '../services/api';
import type { User } from '../types';

// Mock the API
vi.mock('../services/api', () => ({
  authAPI: {
    login: vi.fn(),
    getCurrentUser: vi.fn(),
    logout: vi.fn(),
    changePassword: vi.fn(),
    recoverPassword: vi.fn(),
  },
}));

// Mock useNavigate
const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

// Helper to render component with all providers
const renderLoginScreen = () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthProvider>
          <LoginScreen />
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  );
};

describe('LoginScreen E2E Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    mockNavigate.mockClear();
  });

  /**
   * Test: Login with valid credentials
   * Requirements: 1.1
   */
  it('should successfully login with valid credentials and redirect to dashboard', async () => {
    const user = userEvent.setup();

    // Mock successful login response
    const mockUser: User = {
      id: 1,
      rg: '12345',
      name: 'Test User',
      matricula: 'MAT123',
      role: 'user',
      ala: '1',
      isFirstLogin: false,
      isLocked: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    vi.mocked(authAPI.login).mockResolvedValueOnce({
      user: mockUser,
      token: 'mock-jwt-token',
    });

    renderLoginScreen();

    // Verify login form is displayed
    expect(screen.getByText('Entrar no Sistema')).toBeInTheDocument();
    expect(screen.getByLabelText('RG')).toBeInTheDocument();
    expect(screen.getByLabelText('Senha')).toBeInTheDocument();

    // Fill in the form
    const rgInput = screen.getByLabelText('RG');
    const passwordInput = screen.getByLabelText('Senha');
    const submitButton = screen.getByRole('button', { name: /entrar/i });

    await user.type(rgInput, '12345');
    await user.type(passwordInput, 'password123');

    // Submit the form
    await user.click(submitButton);

    // Wait for API call
    await waitFor(() => {
      expect(authAPI.login).toHaveBeenCalledWith({
        rg: '12345',
        password: 'password123',
      });
    });

    // Verify token is stored in localStorage
    await waitFor(() => {
      expect(localStorage.setItem).toHaveBeenCalledWith('auth_token', 'mock-jwt-token');
    });

    // Verify redirect to dashboard (since isFirstLogin is false)
    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith('/dashboard', { replace: true });
    });
  });

  /**
   * Test: Login with invalid credentials
   * Requirements: 1.2
   */
  it('should display error message with invalid credentials', async () => {
    const user = userEvent.setup();

    // Mock failed login response with proper AxiosError structure
    const axiosError = {
      isAxiosError: true,
      response: {
        status: 401,
        data: {
          message: 'RG ou senha inválidos',
        },
      },
      config: {},
      toJSON: () => ({}),
    };

    vi.mocked(authAPI.login).mockRejectedValueOnce(axiosError);

    renderLoginScreen();

    // Fill in the form with invalid credentials
    const rgInput = screen.getByLabelText('RG');
    const passwordInput = screen.getByLabelText('Senha');
    const submitButton = screen.getByRole('button', { name: /entrar/i });

    await user.type(rgInput, 'invalid');
    await user.type(passwordInput, 'wrong');
    await user.click(submitButton);

    // Wait for error message to appear
    await waitFor(() => {
      expect(screen.getByText(/RG ou senha inválidos/i)).toBeInTheDocument();
    });

    // Verify no token is stored
    expect(localStorage.setItem).not.toHaveBeenCalledWith(
      'auth_token',
      expect.anything()
    );

    // Verify no navigation occurred
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  /**
   * Test: Redirect to password change on first login
   * Requirements: 2.1
   */
  it('should redirect to password change screen on first login', async () => {
    const user = userEvent.setup();

    // Mock successful login with first login flag
    const mockUser: User = {
      id: 1,
      rg: '12345',
      name: 'New User',
      matricula: 'MAT123',
      role: 'user',
      ala: '1',
      isFirstLogin: true, // First login
      isLocked: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    vi.mocked(authAPI.login).mockResolvedValueOnce({
      user: mockUser,
      token: 'mock-jwt-token',
    });

    renderLoginScreen();

    // Fill in and submit the form
    const rgInput = screen.getByLabelText('RG');
    const passwordInput = screen.getByLabelText('Senha');
    const submitButton = screen.getByRole('button', { name: /entrar/i });

    await user.type(rgInput, '12345');
    await user.type(passwordInput, 'cpf12345678901');
    await user.click(submitButton);

    // Wait for API call
    await waitFor(() => {
      expect(authAPI.login).toHaveBeenCalled();
    });

    // Verify password change modal is shown (since isFirstLogin is true)
    await waitFor(() => {
      expect(screen.getByText('Alterar Senha Obrigatória')).toBeInTheDocument();
      expect(screen.getByText(/Primeiro acesso detectado/)).toBeInTheDocument();
    });

    // Verify modal is in forced mode (no cancel button)
    expect(screen.queryByRole('button', { name: /Cancelar/i })).not.toBeInTheDocument();
  });

  /**
   * Test: Display account locked message after 3 failed attempts
   * Requirements: 1.3
   */
  it('should display account locked message when account is locked', async () => {
    const user = userEvent.setup();

    // Mock account locked response with proper AxiosError structure
    const axiosError = {
      isAxiosError: true,
      response: {
        status: 423,
        data: {
          message:
            'Conta bloqueada temporariamente após 3 tentativas falhas. Tente novamente em 15 minutos.',
        },
      },
      config: {},
      toJSON: () => ({}),
    };

    vi.mocked(authAPI.login).mockRejectedValueOnce(axiosError);

    renderLoginScreen();

    // Fill in and submit the form
    const rgInput = screen.getByLabelText('RG');
    const passwordInput = screen.getByLabelText('Senha');
    const submitButton = screen.getByRole('button', { name: /entrar/i });

    await user.type(rgInput, '12345');
    await user.type(passwordInput, 'wrong');
    await user.click(submitButton);

    // Wait for error message
    await waitFor(() => {
      expect(
        screen.getByText(/Conta bloqueada temporariamente/i)
      ).toBeInTheDocument();
    });
  });

  /**
   * Test: Form validation
   */
  it('should validate required fields before submission', async () => {
    const user = userEvent.setup();

    renderLoginScreen();

    const submitButton = screen.getByRole('button', { name: /entrar/i });

    // Try to submit empty form
    await user.click(submitButton);

    // Verify validation errors appear
    await waitFor(() => {
      expect(screen.getByText('RG é obrigatório')).toBeInTheDocument();
      expect(screen.getByText('Senha é obrigatória')).toBeInTheDocument();
    });

    // Verify API was not called
    expect(authAPI.login).not.toHaveBeenCalled();
  });

  /**
   * Test: Loading state during login
   */
  it('should show loading state during login attempt', async () => {
    const user = userEvent.setup();

    // Mock a delayed login response
    vi.mocked(authAPI.login).mockImplementation(
      () =>
        new Promise((resolve) => {
          setTimeout(() => {
            resolve({
              user: {
                id: 1,
                rg: '12345',
                name: 'Test User',
                matricula: 'MAT123',
                role: 'user',
                ala: '1',
                isFirstLogin: false,
                isLocked: false,
                createdAt: new Date(),
                updatedAt: new Date(),
              },
              token: 'mock-jwt-token',
            });
          }, 100);
        })
    );

    renderLoginScreen();

    // Fill in and submit the form
    const rgInput = screen.getByLabelText('RG');
    const passwordInput = screen.getByLabelText('Senha');
    const submitButton = screen.getByRole('button', { name: /entrar/i });

    await user.type(rgInput, '12345');
    await user.type(passwordInput, 'password123');
    await user.click(submitButton);

    // Verify loading state is shown
    await waitFor(() => {
      expect(screen.getByText('Entrando...')).toBeInTheDocument();
    });

    // Wait for loading to complete
    await waitFor(() => {
      expect(screen.queryByText('Entrando...')).not.toBeInTheDocument();
    });
  });

  /**
   * Test: Password recovery link
   */
  it('should have a link to password recovery page', () => {
    renderLoginScreen();

    const recoveryLink = screen.getByText('Esqueceu sua senha?');
    expect(recoveryLink).toBeInTheDocument();
    expect(recoveryLink).toHaveAttribute('href', '/recover-password');
  });

  /**
   * Test: First login information display
   */
  it('should display first login instructions', () => {
    renderLoginScreen();

    expect(screen.getByText(/Primeiro acesso\?/i)).toBeInTheDocument();
    expect(screen.getByText(/Use seu RG e CPF como senha/i)).toBeInTheDocument();
  });
});
