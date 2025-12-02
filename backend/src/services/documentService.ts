import PDFDocument from 'pdfkit';
import prisma from '../lib/prisma';
import { promises as fs } from 'fs';
import path from 'path';
import { PermutaWithRelations } from '../repositories/PermutaRepository';

export interface DocumentValidationResult {
  valid: boolean;
  error?: string;
}

export class DocumentService {
  private readonly UPLOAD_DIR = path.join(process.cwd(), 'uploads', 'documents');
  private readonly MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
  private readonly ALLOWED_MIME_TYPES = ['application/pdf', 'application/pkcs7-signature'];
  private readonly ALLOWED_EXTENSIONS = ['.pdf', '.p7s'];

  constructor() {
    // Ensure upload directory exists
    this.ensureUploadDirectory();
  }

  private async ensureUploadDirectory(): Promise<void> {
    try {
      await fs.mkdir(this.UPLOAD_DIR, { recursive: true });
    } catch (error) {
      console.error('Error creating upload directory:', error);
    }
  }

  /**
   * Generate PDF document for a permuta
   * Implements Requirements 8.1, 8.2
   * Property 22: PDF generation includes all required fields
   */
  async generatePermutaPDF(permutaId: number): Promise<Buffer> {
    // Get permuta with all relations
    const permuta = await prisma.permuta.findUnique({
      where: { id: permutaId },
      include: {
        requester: {
          select: {
            id: true,
            name: true,
            rg: true,
            matricula: true,
            ala: true,
          },
        },
        substitute: {
          select: {
            id: true,
            name: true,
            rg: true,
            matricula: true,
            ala: true,
          },
        },
      },
    });

    if (!permuta) {
      throw new Error('Permuta não encontrada');
    }

    if (!permuta.substitute) {
      throw new Error('Permuta não possui substituto definido');
    }

    return new Promise((resolve, reject) => {
      try {
        const doc = new PDFDocument({
          size: 'A4',
          margins: { top: 50, bottom: 50, left: 50, right: 50 },
        });

        const chunks: Buffer[] = [];

        doc.on('data', (chunk) => chunks.push(chunk));
        doc.on('end', () => resolve(Buffer.concat(chunks)));
        doc.on('error', reject);

        // Header
        doc
          .fontSize(18)
          .font('Helvetica-Bold')
          .text('CORPO DE BOMBEIROS MILITAR DO ESTADO DO RIO DE JANEIRO', {
            align: 'center',
          });

        doc.moveDown(0.5);

        doc
          .fontSize(16)
          .text('SOLICITAÇÃO DE PERMUTA DE SERVIÇO', {
            align: 'center',
          });

        doc.moveDown(1);

        // Watermark with permuta ID
        doc
          .fontSize(10)
          .fillColor('#999999')
          .text(`ID da Permuta: ${permuta.id}`, {
            align: 'right',
          });

        doc.fillColor('#000000');
        doc.moveDown(1);

        // Requester information
        doc
          .fontSize(14)
          .font('Helvetica-Bold')
          .text('SOLICITANTE (Quem sai do serviço)');

        doc.moveDown(0.5);

        doc.fontSize(12).font('Helvetica');
        doc.text(`Nome: ${permuta.requester.name}`);
        doc.text(`RG: ${permuta.requester.rg}`);
        doc.text(`Matrícula: ${permuta.requester.matricula}`);
        doc.text(`Ala: ${permuta.requester.ala}`);

        doc.moveDown(1);

        // Substitute information
        doc
          .fontSize(14)
          .font('Helvetica-Bold')
          .text('SUBSTITUTO (Quem entra no serviço)');

        doc.moveDown(0.5);

        doc.fontSize(12).font('Helvetica');
        doc.text(`Nome: ${permuta.substitute.name}`);
        doc.text(`RG: ${permuta.substitute.rg}`);
        doc.text(`Matrícula: ${permuta.substitute.matricula}`);
        doc.text(`Ala: ${permuta.substitute.ala}`);

        doc.moveDown(1);

        // Permuta details
        doc
          .fontSize(14)
          .font('Helvetica-Bold')
          .text('DETALHES DA PERMUTA');

        doc.moveDown(0.5);

        doc.fontSize(12).font('Helvetica');
        doc.text(`Data de Saída: ${this.formatDate(permuta.dateOut)}`);
        doc.text(`Data de Entrada: ${this.formatDate(permuta.dateIn)}`);
        doc.text(`Tipo: ${this.formatPermutaType(permuta.permutaType)}`);
        doc.text(`Status: ${permuta.status}`);
        doc.text(`Data de Criação: ${this.formatDate(permuta.createdAt)}`);

        doc.moveDown(2);

        // Signature section
        doc
          .fontSize(12)
          .font('Helvetica-Bold')
          .text('ASSINATURAS', { align: 'center' });

        doc.moveDown(2);

        // Requester signature
        doc.fontSize(10).font('Helvetica');
        doc.text('_'.repeat(50), { align: 'left' });
        doc.text(`${permuta.requester.name}`, { align: 'left' });
        doc.text('Solicitante', { align: 'left' });

        doc.moveDown(2);

        // Substitute signature
        doc.text('_'.repeat(50), { align: 'left' });
        doc.text(`${permuta.substitute.name}`, { align: 'left' });
        doc.text('Substituto', { align: 'left' });

        doc.moveDown(3);

        // Footer
        doc
          .fontSize(8)
          .fillColor('#666666')
          .text(
            'Este documento foi gerado automaticamente pelo Sistema de Gestão de Permutas (SGP)',
            {
              align: 'center',
            }
          );

        doc.text(`Gerado em: ${this.formatDateTime(new Date())}`, {
          align: 'center',
        });

        // Finalize PDF
        doc.end();
      } catch (error) {
        reject(error);
      }
    });
  }

  /**
   * Validate uploaded document
   * Implements Requirement 8.3
   * Property 23: File upload validates format
   */
  validateDocument(file: {
    originalname: string;
    mimetype: string;
    size: number;
  }): DocumentValidationResult {
    // Check file size
    if (file.size > this.MAX_FILE_SIZE) {
      return {
        valid: false,
        error: `Arquivo muito grande. Tamanho máximo: ${this.MAX_FILE_SIZE / 1024 / 1024}MB`,
      };
    }

    // Check MIME type
    if (!this.ALLOWED_MIME_TYPES.includes(file.mimetype)) {
      return {
        valid: false,
        error: 'Tipo de arquivo inválido. Apenas PDF e P7S são permitidos',
      };
    }

    // Check file extension
    const ext = path.extname(file.originalname).toLowerCase();
    if (!this.ALLOWED_EXTENSIONS.includes(ext)) {
      return {
        valid: false,
        error: 'Extensão de arquivo inválida. Apenas .pdf e .p7s são permitidos',
      };
    }

    return { valid: true };
  }

  /**
   * Store uploaded document
   * Implements Requirement 8.3, 8.4
   */
  async storeDocument(
    permutaId: number,
    file: {
      originalname: string;
      mimetype: string;
      size: number;
      buffer: Buffer;
    },
    userId: number
  ): Promise<string> {
    // Validate document
    const validation = this.validateDocument(file);
    if (!validation.valid) {
      throw new Error(validation.error);
    }

    // Generate unique filename
    const ext = path.extname(file.originalname);
    const filename = `permuta_${permutaId}_${Date.now()}${ext}`;
    const filepath = path.join(this.UPLOAD_DIR, filename);

    // Save file to disk
    await fs.writeFile(filepath, file.buffer);

    // Update permuta with document URL
    const documentUrl = `/documents/${filename}`;
    await prisma.permuta.update({
      where: { id: permutaId },
      data: { documentUrl },
    });

    // Create history entry
    await prisma.permutaHistory.create({
      data: {
        permutaId,
        actorId: userId,
        action: 'Documento assinado enviado',
        description: `Documento ${filename} enviado`,
      },
    });

    // Log audit
    await prisma.auditLog.create({
      data: {
        userId,
        actionType: 'DOCUMENT_UPLOADED',
        entityType: 'PERMUTA',
        entityId: permutaId,
        description: `Documento assinado enviado para permuta ${permutaId}`,
        metadata: {
          permutaId,
          filename,
          filesize: file.size,
        },
      },
    });

    return documentUrl;
  }

  /**
   * Get document URL for download
   * Implements Requirement 8.1
   */
  async getDocumentUrl(permutaId: number): Promise<string | null> {
    const permuta = await prisma.permuta.findUnique({
      where: { id: permutaId },
      select: { documentUrl: true },
    });

    return permuta?.documentUrl || null;
  }

  /**
   * Get document file path
   */
  async getDocumentPath(permutaId: number): Promise<string | null> {
    const documentUrl = await this.getDocumentUrl(permutaId);
    if (!documentUrl) {
      return null;
    }

    const filename = path.basename(documentUrl);
    return path.join(this.UPLOAD_DIR, filename);
  }

  /**
   * Check if document exists
   */
  async documentExists(permutaId: number): Promise<boolean> {
    const filepath = await this.getDocumentPath(permutaId);
    if (!filepath) {
      return false;
    }

    try {
      await fs.access(filepath);
      return true;
    } catch {
      return false;
    }
  }

  // Helper methods
  private formatDate(date: Date): string {
    return new Date(date).toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  }

  private formatDateTime(date: Date): string {
    return new Date(date).toLocaleString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  private formatPermutaType(type: string): string {
    const types: Record<string, string> = {
      SERVICO_24H: 'Serviço 24h',
      EXPEDIENTE: 'Expediente',
    };
    return types[type] || type;
  }
}

export const documentService = new DocumentService();
