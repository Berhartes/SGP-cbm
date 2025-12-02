/**
 * SignatureFlow Component Tests
 * Tests the 3-step signature wizard
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { SignatureFlow } from './SignatureFlow';
import { permutasAPI } from '../services/api';
import type { Permuta } from '../types';

// Mock the API
vi.mock('../services/api', () => ({
  permutasAPI: {
    downloadDocument: vi.fn(),
    uploadSignedDocument: vi.fn(),
  },
}));

// Mock window.open
const mockWindowOpen = vi.fn();
window.open = mockWindowOpen;

// Mock URL.createObjectURL and revokeObjectURL
global.URL.createObjectURL = vi.fn(() => 'blob:mock-url');
global.URL.revokeObjectURL = vi.fn();

describe('SignatureFlow', () => {
  const mockPermuta: Permuta = {
    id: 1,
    requesterId: 1,
    requesterName: 'João Silva',
    substituteId: 2,
    substituteName: 'Maria Santos',
    dateOut: new Date('2025-12-15'),
    dateIn: new Date('2025-12-17'),
    permutaType: 'servico_24h',
    status: 'Aguardando Assinatura Solicitante',
    history: [],
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const mockOnComplete = vi.fn();
  const mockOnCancel = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should render step 1 initially', () => {
    render(
      <SignatureFlow
        permuta={mockPermuta}
        onComplete={mockOnComplete}
        onCancel={mockOnCancel}
      />
    );

    expect(screen.getByText('Fluxo de Assinatura')).toBeInTheDocument();
    expect(screen.getByText('Baixar Documento')).toBeInTheDocument();
    expect(screen.getByText(/Primeiro, baixe o documento PDF/)).toBeInTheDocument();
  });

  it('should display permuta information in step 1', () => {
    render(
      <SignatureFlow
        permuta={mockPermuta}
        onComplete={mockOnComplete}
        onCancel={mockOnCancel}
      />
    );

    expect(screen.getByText('Permuta #1')).toBeInTheDocument();
    expect(screen.getByText(/Solicitante: João Silva/)).toBeInTheDocument();
    expect(screen.getByText(/Substituto: Maria Santos/)).toBeInTheDocument();
  });

  it('should download PDF when button is clicked', async () => {
    const mockBlob = new Blob(['pdf content'], { type: 'application/pdf' });
    vi.mocked(permutasAPI.downloadDocument).mockResolvedValue(mockBlob);

    render(
      <SignatureFlow
        permuta={mockPermuta}
        onComplete={mockOnComplete}
        onCancel={mockOnCancel}
      />
    );

    const downloadButton = screen.getByRole('button', { name: /Baixar PDF/i });
    fireEvent.click(downloadButton);

    await waitFor(() => {
      expect(permutasAPI.downloadDocument).toHaveBeenCalledWith(1);
    });
  });

  it('should navigate to step 2 when next is clicked', () => {
    render(
      <SignatureFlow
        permuta={mockPermuta}
        onComplete={mockOnComplete}
        onCancel={mockOnCancel}
      />
    );

    const nextButton = screen.getByRole('button', { name: /Próximo/i });
    fireEvent.click(nextButton);

    expect(screen.getByText('Assinar Digitalmente')).toBeInTheDocument();
    expect(screen.getByText(/Use o Assinador Gov.br/)).toBeInTheDocument();
  });

  it('should open Gov.br assinador in step 2', () => {
    render(
      <SignatureFlow
        permuta={mockPermuta}
        onComplete={mockOnComplete}
        onCancel={mockOnCancel}
      />
    );

    // Navigate to step 2
    fireEvent.click(screen.getByRole('button', { name: /Próximo/i }));

    // Click open assinador button
    const assinadorButton = screen.getByRole('button', { name: /Abrir Assinador Gov.br/i });
    fireEvent.click(assinadorButton);

    expect(mockWindowOpen).toHaveBeenCalledWith('https://assinador.iti.br/', '_blank');
  });

  it('should navigate back from step 2 to step 1', () => {
    render(
      <SignatureFlow
        permuta={mockPermuta}
        onComplete={mockOnComplete}
        onCancel={mockOnCancel}
      />
    );

    // Navigate to step 2
    fireEvent.click(screen.getByRole('button', { name: /Próximo/i }));
    expect(screen.getByText('Assinar Digitalmente')).toBeInTheDocument();

    // Navigate back
    const backButton = screen.getByRole('button', { name: /Voltar/i });
    fireEvent.click(backButton);

    expect(screen.getByText('Baixar Documento')).toBeInTheDocument();
  });

  it('should navigate to step 3 from step 2', () => {
    render(
      <SignatureFlow
        permuta={mockPermuta}
        onComplete={mockOnComplete}
        onCancel={mockOnCancel}
      />
    );

    // Navigate to step 2
    fireEvent.click(screen.getByRole('button', { name: /Próximo/i }));

    // Navigate to step 3
    const nextButtons = screen.getAllByRole('button', { name: /Próximo/i });
    fireEvent.click(nextButtons[0]);

    expect(screen.getByText('Enviar Documento Assinado')).toBeInTheDocument();
  });

  it('should validate file type in step 3', async () => {
    render(
      <SignatureFlow
        permuta={mockPermuta}
        onComplete={mockOnComplete}
        onCancel={mockOnCancel}
      />
    );

    // Navigate to step 3
    fireEvent.click(screen.getByRole('button', { name: /Próximo/i }));
    const nextButtons = screen.getAllByRole('button', { name: /Próximo/i });
    fireEvent.click(nextButtons[0]);

    // Try to upload invalid file type
    const fileInput = screen.getByLabelText(/Clique para selecionar o arquivo/i) as HTMLInputElement;
    const invalidFile = new File(['content'], 'test.txt', { type: 'text/plain' });

    fireEvent.change(fileInput, { target: { files: [invalidFile] } });

    await waitFor(() => {
      expect(screen.getByText(/Formato de arquivo inválido/i)).toBeInTheDocument();
    });
  });

  it('should validate file size in step 3', async () => {
    render(
      <SignatureFlow
        permuta={mockPermuta}
        onComplete={mockOnComplete}
        onCancel={mockOnCancel}
      />
    );

    // Navigate to step 3
    fireEvent.click(screen.getByRole('button', { name: /Próximo/i }));
    const nextButtons = screen.getAllByRole('button', { name: /Próximo/i });
    fireEvent.click(nextButtons[0]);

    // Try to upload file that's too large (> 10MB)
    const fileInput = screen.getByLabelText(/Clique para selecionar o arquivo/i) as HTMLInputElement;
    const largeFile = new File(['x'.repeat(11 * 1024 * 1024)], 'large.pdf', { type: 'application/pdf' });
    Object.defineProperty(largeFile, 'size', { value: 11 * 1024 * 1024 });

    fireEvent.change(fileInput, { target: { files: [largeFile] } });

    await waitFor(() => {
      expect(screen.getByText(/Arquivo muito grande/i)).toBeInTheDocument();
    });
  });

  it('should accept valid PDF file in step 3', async () => {
    render(
      <SignatureFlow
        permuta={mockPermuta}
        onComplete={mockOnComplete}
        onCancel={mockOnCancel}
      />
    );

    // Navigate to step 3
    fireEvent.click(screen.getByRole('button', { name: /Próximo/i }));
    const nextButtons = screen.getAllByRole('button', { name: /Próximo/i });
    fireEvent.click(nextButtons[0]);

    // Upload valid PDF file
    const fileInput = screen.getByLabelText(/Clique para selecionar o arquivo/i) as HTMLInputElement;
    const validFile = new File(['pdf content'], 'signed.pdf', { type: 'application/pdf' });

    fireEvent.change(fileInput, { target: { files: [validFile] } });

    await waitFor(() => {
      expect(screen.getByText('signed.pdf')).toBeInTheDocument();
    });
  });

  it('should accept valid P7S file in step 3', async () => {
    render(
      <SignatureFlow
        permuta={mockPermuta}
        onComplete={mockOnComplete}
        onCancel={mockOnCancel}
      />
    );

    // Navigate to step 3
    fireEvent.click(screen.getByRole('button', { name: /Próximo/i }));
    const nextButtons = screen.getAllByRole('button', { name: /Próximo/i });
    fireEvent.click(nextButtons[0]);

    // Upload valid P7S file
    const fileInput = screen.getByLabelText(/Clique para selecionar o arquivo/i) as HTMLInputElement;
    const validFile = new File(['p7s content'], 'signed.p7s', { type: 'application/pkcs7-signature' });

    fireEvent.change(fileInput, { target: { files: [validFile] } });

    await waitFor(() => {
      expect(screen.getByText('signed.p7s')).toBeInTheDocument();
    });
  });

  it('should upload document and call onComplete', async () => {
    vi.mocked(permutasAPI.uploadSignedDocument).mockResolvedValue({
      message: 'Documento enviado com sucesso',
      documentUrl: '/documents/permuta-1.pdf',
    });

    render(
      <SignatureFlow
        permuta={mockPermuta}
        onComplete={mockOnComplete}
        onCancel={mockOnCancel}
      />
    );

    // Navigate to step 3
    fireEvent.click(screen.getByRole('button', { name: /Próximo/i }));
    const nextButtons = screen.getAllByRole('button', { name: /Próximo/i });
    fireEvent.click(nextButtons[0]);

    // Upload valid file
    const fileInput = screen.getByLabelText(/Clique para selecionar o arquivo/i) as HTMLInputElement;
    const validFile = new File(['pdf content'], 'signed.pdf', { type: 'application/pdf' });
    fireEvent.change(fileInput, { target: { files: [validFile] } });

    // Click upload button
    await waitFor(() => {
      const uploadButton = screen.getByRole('button', { name: /Enviar Documento/i });
      expect(uploadButton).not.toBeDisabled();
    });

    const uploadButton = screen.getByRole('button', { name: /Enviar Documento/i });
    fireEvent.click(uploadButton);

    await waitFor(() => {
      expect(permutasAPI.uploadSignedDocument).toHaveBeenCalledWith(1, validFile);
    });

    // Wait for success message and onComplete call
    await waitFor(() => {
      expect(screen.getByText(/Documento enviado com sucesso/i)).toBeInTheDocument();
    }, { timeout: 2000 });

    await waitFor(() => {
      expect(mockOnComplete).toHaveBeenCalled();
    }, { timeout: 2000 });
  });

  it('should display error when upload fails', async () => {
    vi.mocked(permutasAPI.uploadSignedDocument).mockRejectedValue({
      response: { data: { message: 'Erro ao processar documento' } },
    });

    render(
      <SignatureFlow
        permuta={mockPermuta}
        onComplete={mockOnComplete}
        onCancel={mockOnCancel}
      />
    );

    // Navigate to step 3
    fireEvent.click(screen.getByRole('button', { name: /Próximo/i }));
    const nextButtons = screen.getAllByRole('button', { name: /Próximo/i });
    fireEvent.click(nextButtons[0]);

    // Upload valid file
    const fileInput = screen.getByLabelText(/Clique para selecionar o arquivo/i) as HTMLInputElement;
    const validFile = new File(['pdf content'], 'signed.pdf', { type: 'application/pdf' });
    fireEvent.change(fileInput, { target: { files: [validFile] } });

    // Click upload button
    await waitFor(() => {
      const uploadButton = screen.getByRole('button', { name: /Enviar Documento/i });
      expect(uploadButton).not.toBeDisabled();
    });

    const uploadButton = screen.getByRole('button', { name: /Enviar Documento/i });
    fireEvent.click(uploadButton);

    await waitFor(() => {
      expect(screen.getByText(/Erro ao processar documento/i)).toBeInTheDocument();
    });

    expect(mockOnComplete).not.toHaveBeenCalled();
  });

  it('should call onCancel when close button is clicked', () => {
    render(
      <SignatureFlow
        permuta={mockPermuta}
        onComplete={mockOnComplete}
        onCancel={mockOnCancel}
      />
    );

    const closeButton = screen.getByRole('button', { name: '' }); // X button has no text
    fireEvent.click(closeButton);

    expect(mockOnCancel).toHaveBeenCalled();
  });

  it('should show progress indicator with correct step highlighted', () => {
    render(
      <SignatureFlow
        permuta={mockPermuta}
        onComplete={mockOnComplete}
        onCancel={mockOnCancel}
      />
    );

    // Step 1 should be visible
    expect(screen.getByText('Baixar Documento')).toBeInTheDocument();

    // Navigate to step 2
    fireEvent.click(screen.getByRole('button', { name: /Próximo/i }));

    // Step 2 should now be highlighted
    expect(screen.getByText('Assinar Digitalmente')).toBeInTheDocument();
    
    // Navigate to step 3
    const nextButtons = screen.getAllByRole('button', { name: /Próximo/i });
    fireEvent.click(nextButtons[0]);
    
    // Step 3 should now be visible
    expect(screen.getByText('Enviar Documento Assinado')).toBeInTheDocument();
  });
});
