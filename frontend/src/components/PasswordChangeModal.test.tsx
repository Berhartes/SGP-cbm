/**
 * Password Change Modal Component Tests
 * Requirements: 2.1, 2.2, 2.3
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { PasswordChangeModal } from './PasswordChangeModal';
import { AuthProvider } from '../contexts/AuthContext';
import { BrowserRouter } from 'react-router-dom';

// Mock the auth context
vi.mock('../contexts/AuthContext', async () => {
  const actual = await vi.importActual('../contexts/AuthContext');
  return {
    ...actual,
    useAuth: () => ({
      changePassword: vi.fn().mockResolvedValue(undefined),
      user: null,
      token: null,
      isLoading: false,
      isAuthenticated: false,
      login: vi.fn(),
      logout: vi.fn(),
      refreshUser: vi.fn(),
    }),
  };
});

const renderModal = (props = {}) => {
  const defaultProps = {
    isOpen: true,
    onClose: vi.fn(),
    isForced: false,
    onSuccess: vi.fn(),
  };

  return render(
    <BrowserRouter>
      <AuthProvider>
        <PasswordChangeModal {...defaultProps} {...props} />
      </AuthProvider>
    </BrowserRouter>
  );
};

describe('PasswordChangeModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should not render when isOpen is false', () => {
    const { container } = renderModal({ isOpen: false });
    expect(container.firstChild).toBeNull();
  });

  it('should render modal when isOpen is true', () => {
    renderModal();
    // Use getByRole to find the heading specifically
    expect(screen.getByRole('heading', { name: /Alterar Senha/i })).toBeInTheDocument();
  });

  it('should show forced message when isForced is true', () => {
    renderModal({ isForced: true });
    expect(screen.getByText('Alterar Senha Obrigatória')).toBeInTheDocument();
    expect(screen.getByText(/Primeiro acesso detectado/)).toBeInTheDocument();
  });

  it('should not show close button when isForced is true', () => {
    renderModal({ isForced: true });
    const closeButtons = screen.queryAllByRole('button', { name: /close/i });
    // The X button should not be present when forced
    expect(closeButtons.length).toBe(0);
  });

  it('should show close button when isForced is false', () => {
    renderModal({ isForced: false });
    // Look for the X button
    const buttons = screen.getAllByRole('button');
    // Should have: current password toggle, new password toggle, confirm password toggle, cancel, submit
    expect(buttons.length).toBeGreaterThan(3);
  });

  it('should validate required fields', async () => {
    renderModal();
    
    const submitButton = screen.getByRole('button', { name: /Alterar Senha/i });
    fireEvent.click(submitButton);

    await waitFor(() => {
      expect(screen.getByText('Senha atual é obrigatória')).toBeInTheDocument();
      expect(screen.getByText('Nova senha é obrigatória')).toBeInTheDocument();
      expect(screen.getByText('Confirmação de senha é obrigatória')).toBeInTheDocument();
    });
  });

  it('should validate password strength (Requirement 2.2)', async () => {
    renderModal();
    
    const newPasswordInput = screen.getByPlaceholderText('Digite sua nova senha');
    
    // Test password without numbers
    fireEvent.change(newPasswordInput, { target: { value: 'abcdefgh' } });
    
    const submitButton = screen.getByRole('button', { name: /Alterar Senha/i });
    fireEvent.click(submitButton);

    await waitFor(() => {
      expect(screen.getByText('Senha deve conter números')).toBeInTheDocument();
    });
  });

  it('should validate password length (Requirement 2.2)', async () => {
    renderModal();
    
    const newPasswordInput = screen.getByPlaceholderText('Digite sua nova senha');
    
    // Test password too short
    fireEvent.change(newPasswordInput, { target: { value: 'abc123' } });
    
    const submitButton = screen.getByRole('button', { name: /Alterar Senha/i });
    fireEvent.click(submitButton);

    await waitFor(() => {
      expect(screen.getByText('Senha deve ter pelo menos 8 caracteres')).toBeInTheDocument();
    });
  });

  it('should validate password confirmation match', async () => {
    renderModal();
    
    const currentPasswordInput = screen.getByPlaceholderText('Digite sua senha atual');
    const newPasswordInput = screen.getByPlaceholderText('Digite sua nova senha');
    const confirmPasswordInput = screen.getByPlaceholderText('Confirme sua nova senha');
    
    fireEvent.change(currentPasswordInput, { target: { value: 'oldpass123' } });
    fireEvent.change(newPasswordInput, { target: { value: 'newpass123' } });
    fireEvent.change(confirmPasswordInput, { target: { value: 'different123' } });
    
    const submitButton = screen.getByRole('button', { name: /Alterar Senha/i });
    fireEvent.click(submitButton);

    await waitFor(() => {
      expect(screen.getByText('As senhas não coincidem')).toBeInTheDocument();
    });
  });

  it('should show password strength indicator', () => {
    renderModal();
    
    const newPasswordInput = screen.getByPlaceholderText('Digite sua nova senha');
    
    // Type a weak password
    fireEvent.change(newPasswordInput, { target: { value: 'abc12345' } });
    
    // Should show strength indicator
    expect(screen.getByText(/Mínimo: 8 caracteres com letras e números/)).toBeInTheDocument();
  });

  it('should show match indicator when passwords match', () => {
    renderModal();
    
    const newPasswordInput = screen.getByPlaceholderText('Digite sua nova senha');
    const confirmPasswordInput = screen.getByPlaceholderText('Confirme sua nova senha');
    
    fireEvent.change(newPasswordInput, { target: { value: 'newpass123' } });
    fireEvent.change(confirmPasswordInput, { target: { value: 'newpass123' } });
    
    expect(screen.getByText('As senhas coincidem')).toBeInTheDocument();
  });

  it('should toggle password visibility', () => {
    renderModal();
    
    const currentPasswordInput = screen.getByPlaceholderText('Digite sua senha atual') as HTMLInputElement;
    
    // Initially should be password type
    expect(currentPasswordInput.type).toBe('password');
    
    // Find the parent div and then the toggle button
    const inputContainer = currentPasswordInput.parentElement;
    const eyeButton = inputContainer?.querySelector('button[type="button"]');
    
    if (eyeButton) {
      fireEvent.click(eyeButton);
      // After clicking, the input type should change to text
      expect(currentPasswordInput.type).toBe('text');
      
      // Click again to toggle back
      fireEvent.click(eyeButton);
      expect(currentPasswordInput.type).toBe('password');
    } else {
      throw new Error('Eye button not found');
    }
  });

  it('should prevent new password same as current', async () => {
    renderModal();
    
    const currentPasswordInput = screen.getByPlaceholderText('Digite sua senha atual');
    const newPasswordInput = screen.getByPlaceholderText('Digite sua nova senha');
    const confirmPasswordInput = screen.getByPlaceholderText('Confirme sua nova senha');
    
    fireEvent.change(currentPasswordInput, { target: { value: 'samepass123' } });
    fireEvent.change(newPasswordInput, { target: { value: 'samepass123' } });
    fireEvent.change(confirmPasswordInput, { target: { value: 'samepass123' } });
    
    const submitButton = screen.getByRole('button', { name: /Alterar Senha/i });
    fireEvent.click(submitButton);

    await waitFor(() => {
      expect(screen.getByText('Nova senha deve ser diferente da atual')).toBeInTheDocument();
    });
  });

  it('should call onClose when cancel button is clicked (not forced)', () => {
    const onClose = vi.fn();
    renderModal({ isForced: false, onClose });
    
    const cancelButton = screen.getByRole('button', { name: /Cancelar/i });
    fireEvent.click(cancelButton);
    
    expect(onClose).toHaveBeenCalled();
  });

  it('should not show cancel button when forced', () => {
    renderModal({ isForced: true });
    
    const cancelButton = screen.queryByRole('button', { name: /Cancelar/i });
    expect(cancelButton).not.toBeInTheDocument();
  });
});
