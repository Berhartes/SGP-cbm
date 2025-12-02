import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { documentService, DocumentService } from './documentService';
import * as fc from 'fast-check';
import path from 'path';

describe('DocumentService', () => {

  describe('validateDocument', () => {
    // Feature: sgp-bombeiros-auth-system, Property 23: File upload validates format
    it('should validate file format correctly', async () => {
      await fc.assert(
        fc.property(
          fc.record({
            filename: fc.oneof(
              fc.constant('document.pdf'),
              fc.constant('document.p7s'),
              fc.constant('document.txt'),
              fc.constant('document.doc'),
              fc.constant('document.jpg')
            ),
            mimetype: fc.oneof(
              fc.constant('application/pdf'),
              fc.constant('application/pkcs7-signature'),
              fc.constant('text/plain'),
              fc.constant('application/msword'),
              fc.constant('image/jpeg')
            ),
            size: fc.integer({ min: 1, max: 15 * 1024 * 1024 }), // 1 byte to 15MB
          }),
          (file) => {
            const result = documentService.validateDocument({
              originalname: file.filename,
              mimetype: file.mimetype,
              size: file.size,
            });

            const ext = path.extname(file.filename).toLowerCase();
            const isValidExtension = ['.pdf', '.p7s'].includes(ext);
            const isValidMimetype = [
              'application/pdf',
              'application/pkcs7-signature',
            ].includes(file.mimetype);
            const isValidSize = file.size <= 10 * 1024 * 1024; // 10MB

            // Should be valid only if all conditions are met
            if (isValidExtension && isValidMimetype && isValidSize) {
              expect(result.valid).toBe(true);
              expect(result.error).toBeUndefined();
            } else {
              expect(result.valid).toBe(false);
              expect(result.error).toBeDefined();
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should reject files that are too large', () => {
      const result = documentService.validateDocument({
        originalname: 'large.pdf',
        mimetype: 'application/pdf',
        size: 11 * 1024 * 1024, // 11MB
      });

      expect(result.valid).toBe(false);
      expect(result.error).toContain('muito grande');
    });

    it('should reject invalid MIME types', () => {
      const result = documentService.validateDocument({
        originalname: 'document.pdf',
        mimetype: 'text/plain',
        size: 1024,
      });

      expect(result.valid).toBe(false);
      expect(result.error).toContain('Tipo de arquivo inválido');
    });

    it('should reject invalid file extensions', () => {
      const result = documentService.validateDocument({
        originalname: 'document.txt',
        mimetype: 'application/pdf',
        size: 1024,
      });

      expect(result.valid).toBe(false);
      expect(result.error).toContain('Extensão de arquivo inválida');
    });

    it('should accept valid PDF files', () => {
      const result = documentService.validateDocument({
        originalname: 'document.pdf',
        mimetype: 'application/pdf',
        size: 1024 * 1024, // 1MB
      });

      expect(result.valid).toBe(true);
      expect(result.error).toBeUndefined();
    });

    it('should accept valid P7S files', () => {
      const result = documentService.validateDocument({
        originalname: 'document.p7s',
        mimetype: 'application/pkcs7-signature',
        size: 1024 * 1024, // 1MB
      });

      expect(result.valid).toBe(true);
      expect(result.error).toBeUndefined();
    });
  });

  describe('storeDocument', () => {
    it.skipIf(!dbAvailable)('should store valid document and update permuta', async () => {
      const permuta = await createTestPermuta();
      const user = await createTestUser();

      const file = {
        originalname: 'signed.pdf',
        mimetype: 'application/pdf',
        size: 1024,
        buffer: Buffer.from('fake pdf content'),
      };

      const documentUrl = await documentService.storeDocument(permuta.id, file, user.id);

      expect(documentUrl).toContain('/documents/');
      expect(documentUrl).toContain('permuta_');
      expect(documentUrl).toContain('.pdf');

      // Verify permuta was updated
      const updatedPermuta = await prisma.permuta.findUnique({
        where: { id: permuta.id },
      });
      expect(updatedPermuta?.documentUrl).toBe(documentUrl);

      // Verify history entry was created
      const history = await prisma.permutaHistory.findFirst({
        where: {
          permutaId: permuta.id,
          action: 'Documento assinado enviado',
        },
      });
      expect(history).toBeDefined();

      // Verify audit log was created
      const auditLog = await prisma.auditLog.findFirst({
        where: {
          entityType: 'PERMUTA',
          entityId: permuta.id,
          actionType: 'DOCUMENT_UPLOADED',
        },
      });
      expect(auditLog).toBeDefined();
    });

    it.skipIf(!dbAvailable)('should reject invalid documents', async () => {
      const permuta = await createTestPermuta();
      const user = await createTestUser();

      const file = {
        originalname: 'document.txt',
        mimetype: 'text/plain',
        size: 1024,
        buffer: Buffer.from('fake content'),
      };

      await expect(
        documentService.storeDocument(permuta.id, file, user.id)
      ).rejects.toThrow('Tipo de arquivo inválido');
    });
  });

  describe('getDocumentUrl', () => {
    it.skipIf(!dbAvailable)('should return document URL if exists', async () => {
      const permuta = await createTestPermuta();
      
      await prisma.permuta.update({
        where: { id: permuta.id },
        data: { documentUrl: '/documents/test.pdf' },
      });

      const url = await documentService.getDocumentUrl(permuta.id);
      expect(url).toBe('/documents/test.pdf');
    });

    it.skipIf(!dbAvailable)('should return null if no document', async () => {
      const permuta = await createTestPermuta();
      const url = await documentService.getDocumentUrl(permuta.id);
      expect(url).toBeNull();
    });

    it.skipIf(!dbAvailable)('should return null if permuta not found', async () => {
      const url = await documentService.getDocumentUrl(99999);
      expect(url).toBeNull();
    });
  });
});
