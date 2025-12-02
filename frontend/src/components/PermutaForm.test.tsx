/**
 * PermutaForm Component Tests
 * Tests for permuta creation form functionality
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { PermutaForm } from './PermutaForm';
import { AuthProvider } from '../contexts/AuthContext';
import * as api from '../services/api';

// Mock the API modules
vi.mock('../services/api', () => ({
  permutasAPI: {
    createPermuta: vi.fn(),
  },
  usersAPI: {
    getUsersByAla: vi.fn(),
  },
  calendarAPI: {
    getAlaForDate: vi.fn(),
  },
}));

// Mock user for testing
const mockUser = {
  id: 1,
  rg: '12345',
  name: 'Test User',
  matricula: '123456',
  role: 'user' as const,
  ala: '1' as const,
  isFirstLogin: false,
  isLocked: false,
  createdAt: new Date(),
  updatedAt: new Date(),
};

const mockExpedienteUser = {
  ...mockUser,
  id: 2,
  ala: 'expediente' as const,
};

const mockSubstitutes = [
  {
    id: 3,
    rg: '54321',
    name: 'Substitute User',
    matricula: '654321',
    role: 'user' as const,
    ala: '1' as const,
    isFirstLogin: false,
    isLocked: false,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
];

// Mock AuthContext
vi.mock('../contexts/AuthContext', async () => {
  const actual = await vi.importActual('../contexts/AuthContext');
  return {
    ...actual,
    useAuth: () => ({
      user: mockUser,
      token: 'mock-token',
      isLoading: false,
      isAuthenticated: true,
      login: vi.fn(),
      logout: vi.fn(),
      changePassword: vi.fn(),
      refreshUser: vi.fn(),
    }),
  };
});

describe('PermutaForm', () => {
  const mockOnClose = vi.fn();
  const mockOnSuccess = vi.fn();
  const selectedDate = new Date(2025, 11, 15); // Dec 15, 2025

  beforeEach(() => {
    vi.clearAllMocks();
    
    // Setup default API mocks
    vi.mocked(api.usersAPI.getUsersByAla).mockResolvedValue(mockSubstitutes);
    vi.mocked(api.calendarAPI.getAlaForDate).mockResolvedValue({
      date: '2025-12-15',
      ala: 1,
    });
  });

  it('should render the form with correct title', () => {
    render(
      <PermutaForm
        selectedDate={selectedDate}
        onClose={mockOnClose}
        onSuccess={mockOnSuccess}
      />
    );

    expect(screen.getByText('Nova Permuta')).toBeInTheDocument();
  });

  it('should display selected date information', async () => {
    render(
      <PermutaForm
        selectedDate={selectedDate}
        onClose={mockOnClose}
        onSuccess={mockOnSuccess}
      />
    );

    await waitFor(() => {
      expect(screen.getByText(/Data selecionada:/)).toBeInTheDocument();
    });
  });

  it('should load and display available substitutes', async () => {
    render(
      <PermutaForm
        selectedDate={selectedDate}
        onClose={mockOnClose}
        onSuccess={mockOnSuccess}
      />
    );

    await waitFor(() => {
      expect(api.usersAPI.getUsersByAla).toHaveBeenCalledWith('1');
    });

    await waitFor(() => {
      const select = screen.getByRole('combobox');
      expect(select).toBeInTheDocument();
    });
  });

  it('should show "define later" checkbox', () => {
    render(
      <PermutaForm
        selectedDate={selectedDate}
        onClose={mockOnClose}
        onSuccess={mockOnSuccess}
      />
    );

    const checkbox = screen.getByLabelText(/Definir substituto depois/i);
    expect(checkbox).toBeInTheDocument();
  });

  it('should hide substitute selection when "define later" is checked', async () => {
    render(
      <PermutaForm
        selectedDate={selectedDate}
        onClose={mockOnClose}
        onSuccess={mockOnSuccess}
      />
    );

    const checkbox = screen.getByLabelText(/Definir substituto depois/i);
    fireEvent.click(checkbox);

    await waitFor(() => {
      expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
    });
  });

  it('should validate that dateIn is after dateOut', async () => {
    render(
      <PermutaForm
        selectedDate={selectedDate}
        onClose={mockOnClose}
        onSuccess={mockOnSuccess}
      />
    );

    // Wait for form to load
    await waitFor(() => {
      expect(screen.getByLabelText(/Data de Entrada/i)).toBeInTheDocument();
    });

    // Set dateIn to be before dateOut
    const dateInInput = screen.getByLabelText(/Data de Entrada/i) as HTMLInputElement;
    fireEvent.change(dateInInput, { target: { value: '2025-12-14' } });

    const submitButton = screen.getByText('Criar Permuta');
    fireEvent.click(submitButton);

    await waitFor(() => {
      expect(screen.getByText(/A data de entrada deve ser posterior/i)).toBeInTheDocument();
    });
  });

  it('should show preview when preview button is clicked', async () => {
    render(
      <PermutaForm
        selectedDate={selectedDate}
        onClose={mockOnClose}
        onSuccess={mockOnSuccess}
      />
    );

    // Check "define later" to make form valid
    const checkbox = screen.getByLabelText(/Definir substituto depois/i);
    fireEvent.click(checkbox);

    await waitFor(() => {
      const previewButton = screen.getByText('Visualizar Resumo');
      fireEvent.click(previewButton);
    });

    await waitFor(() => {
      expect(screen.getByText('Resumo da Permuta')).toBeInTheDocument();
    });
  });

  it('should call onClose when cancel button is clicked', () => {
    render(
      <PermutaForm
        selectedDate={selectedDate}
        onClose={mockOnClose}
        onSuccess={mockOnSuccess}
      />
    );

    const cancelButton = screen.getByText('Cancelar');
    fireEvent.click(cancelButton);

    expect(mockOnClose).toHaveBeenCalled();
  });

  it('should call onClose when X button is clicked', () => {
    render(
      <PermutaForm
        selectedDate={selectedDate}
        onClose={mockOnClose}
        onSuccess={mockOnSuccess}
      />
    );

    const closeButton = screen.getByLabelText('Fechar');
    fireEvent.click(closeButton);

    expect(mockOnClose).toHaveBeenCalled();
  });

  it('should submit form successfully with substitute', async () => {
    vi.mocked(api.permutasAPI.createPermuta).mockResolvedValue({
      id: 1,
      requesterId: 1,
      requesterName: 'Test User',
      substituteId: 3,
      substituteName: 'Substitute User',
      dateOut: new Date('2025-12-15'),
      dateIn: new Date('2025-12-16'),
      permutaType: 'servico_24h',
      status: 'Aguardando Assinatura Solicitante',
      history: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    render(
      <PermutaForm
        selectedDate={selectedDate}
        onClose={mockOnClose}
        onSuccess={mockOnSuccess}
      />
    );

    // Wait for substitutes to load
    await waitFor(() => {
      expect(screen.getByRole('combobox')).toBeInTheDocument();
    });

    // Select a substitute
    const select = screen.getByRole('combobox');
    fireEvent.change(select, { target: { value: '3' } });

    // Submit form
    const submitButton = screen.getByText('Criar Permuta');
    fireEvent.click(submitButton);

    await waitFor(() => {
      expect(api.permutasAPI.createPermuta).toHaveBeenCalledWith({
        dateOut: '2025-12-15',
        dateIn: expect.any(String),
        permutaType: 'servico_24h',
        substituteId: 3,
      });
    });

    await waitFor(() => {
      expect(screen.getByText('Permuta criada com sucesso!')).toBeInTheDocument();
    });
  });

  it('should submit form successfully without substitute (define later)', async () => {
    vi.mocked(api.permutasAPI.createPermuta).mockResolvedValue({
      id: 1,
      requesterId: 1,
      requesterName: 'Test User',
      dateOut: new Date('2025-12-15'),
      dateIn: new Date('2025-12-16'),
      permutaType: 'servico_24h',
      status: 'Pendente de Substituto',
      history: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    render(
      <PermutaForm
        selectedDate={selectedDate}
        onClose={mockOnClose}
        onSuccess={mockOnSuccess}
      />
    );

    // Check "define later"
    const checkbox = screen.getByLabelText(/Definir substituto depois/i);
    fireEvent.click(checkbox);

    // Submit form
    const submitButton = screen.getByText('Criar Permuta');
    fireEvent.click(submitButton);

    await waitFor(() => {
      expect(api.permutasAPI.createPermuta).toHaveBeenCalledWith({
        dateOut: '2025-12-15',
        dateIn: expect.any(String),
        permutaType: 'servico_24h',
        substituteId: undefined,
      });
    });

    await waitFor(() => {
      expect(screen.getByText('Permuta criada com sucesso!')).toBeInTheDocument();
    });
  });

  it('should display error message on submission failure', async () => {
    vi.mocked(api.permutasAPI.createPermuta).mockRejectedValue({
      response: {
        data: {
          message: 'Erro ao criar permuta',
        },
      },
    });

    render(
      <PermutaForm
        selectedDate={selectedDate}
        onClose={mockOnClose}
        onSuccess={mockOnSuccess}
      />
    );

    // Check "define later"
    const checkbox = screen.getByLabelText(/Definir substituto depois/i);
    fireEvent.click(checkbox);

    // Submit form
    const submitButton = screen.getByText('Criar Permuta');
    fireEvent.click(submitButton);

    await waitFor(() => {
      expect(screen.getByText(/Erro ao criar permuta/i)).toBeInTheDocument();
    });
  });

  it('should validate substitute is required when not defining later', async () => {
    render(
      <PermutaForm
        selectedDate={selectedDate}
        onClose={mockOnClose}
        onSuccess={mockOnSuccess}
      />
    );

    // Wait for form to load
    await waitFor(() => {
      expect(screen.getByRole('combobox')).toBeInTheDocument();
    });

    // Try to submit without selecting substitute
    const submitButton = screen.getByText('Criar Permuta');
    fireEvent.click(submitButton);

    await waitFor(() => {
      expect(screen.getByText(/Selecione um substituto ou marque/i)).toBeInTheDocument();
    });
  });
});
