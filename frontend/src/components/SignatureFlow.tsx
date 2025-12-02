/**
 * SignatureFlow Component
 * 3-step wizard for permuta signature process
 * Requirements: 8.1, 8.3, 8.4
 */

import React, { useState } from 'react';
import {
  Download,
  ExternalLink,
  Upload,
  CheckCircle,
  AlertCircle,
  FileText,
  X,
  ChevronRight,
  ChevronLeft,
} from 'lucide-react';
import { permutasAPI } from '../services/api';
import type { Permuta } from '../types';

interface SignatureFlowProps {
  permuta: Permuta;
  onComplete: () => void;
  onCancel: () => void;
}

type Step = 1 | 2 | 3;

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
const ALLOWED_FILE_TYPES = ['application/pdf', 'application/pkcs7-signature', 'application/x-pkcs7-signature'];
const ALLOWED_EXTENSIONS = ['.pdf', '.p7s'];

export const SignatureFlow: React.FC<SignatureFlowProps> = ({
  permuta,
  onComplete,
  onCancel,
}) => {
  const [currentStep, setCurrentStep] = useState<Step>(1);
  const [isDownloading, setIsDownloading] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadSuccess, setUploadSuccess] = useState(false);

  // Step 1: Download PDF
  const handleDownloadPDF = async () => {
    setIsDownloading(true);
    try {
      const blob = await permutasAPI.downloadDocument(permuta.id);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `permuta-${permuta.id}.pdf`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (err: any) {
      alert(err.response?.data?.message || 'Erro ao baixar documento');
    } finally {
      setIsDownloading(false);
    }
  };

  // Step 2: Open Gov.br Assinador
  const handleOpenAssinador = () => {
    // Open Gov.br digital signature service
    window.open('https://assinador.iti.br/', '_blank');
  };

  // Step 3: File validation (Requirements 8.3)
  const validateFile = (file: File): string | null => {
    // Check file size
    if (file.size > MAX_FILE_SIZE) {
      return `Arquivo muito grande. Tamanho máximo: ${MAX_FILE_SIZE / 1024 / 1024}MB`;
    }

    // Check file type
    if (!ALLOWED_FILE_TYPES.includes(file.type)) {
      // Also check extension as fallback
      const extension = file.name.toLowerCase().substring(file.name.lastIndexOf('.'));
      if (!ALLOWED_EXTENSIONS.includes(extension)) {
        return 'Formato de arquivo inválido. Apenas PDF ou P7S são aceitos.';
      }
    }

    return null;
  };

  // Handle file selection
  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    setUploadError(null);
    setSelectedFile(null);

    if (!file) return;

    // Validate file (Requirements 8.3)
    const validationError = validateFile(file);
    if (validationError) {
      setUploadError(validationError);
      return;
    }

    setSelectedFile(file);
  };

  // Handle file upload (Requirements 8.4)
  const handleUploadDocument = async () => {
    if (!selectedFile) {
      setUploadError('Nenhum arquivo selecionado');
      return;
    }

    setIsUploading(true);
    setUploadError(null);

    try {
      await permutasAPI.uploadSignedDocument(permuta.id, selectedFile);
      setUploadSuccess(true);
      
      // Show success feedback for 1.5 seconds before completing
      setTimeout(() => {
        onComplete();
      }, 1500);
    } catch (err: any) {
      setUploadError(err.response?.data?.message || 'Erro ao enviar documento assinado');
    } finally {
      setIsUploading(false);
    }
  };

  // Format file size
  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  // Render step indicator
  const renderStepIndicator = () => (
    <div className="flex items-center justify-center mb-8">
      {[1, 2, 3].map((step) => (
        <React.Fragment key={step}>
          <div
            className={`flex items-center justify-center w-10 h-10 rounded-full border-2 font-semibold transition-colors ${
              currentStep === step
                ? 'bg-blue-600 text-white border-blue-600'
                : currentStep > step
                ? 'bg-green-600 text-white border-green-600'
                : 'bg-gray-200 text-gray-600 border-gray-300'
            }`}
          >
            {currentStep > step ? <CheckCircle className="w-5 h-5" /> : step}
          </div>
          {step < 3 && (
            <div
              className={`w-16 h-1 mx-2 transition-colors ${
                currentStep > step ? 'bg-green-600' : 'bg-gray-300'
              }`}
            />
          )}
        </React.Fragment>
      ))}
    </div>
  );

  // Render Step 1: Download PDF
  const renderStep1 = () => (
    <div className="space-y-6">
      <div className="text-center">
        <div className="inline-flex items-center justify-center w-16 h-16 bg-blue-100 rounded-full mb-4">
          <Download className="w-8 h-8 text-blue-600" />
        </div>
        <h3 className="text-xl font-semibold text-gray-900 mb-2">
          Baixar Documento
        </h3>
        <p className="text-gray-600">
          Primeiro, baixe o documento PDF da permuta para assinar digitalmente.
        </p>
      </div>

      <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
        <div className="flex items-start gap-3">
          <FileText className="w-5 h-5 text-gray-400 mt-0.5" />
          <div className="flex-1">
            <p className="font-medium text-gray-900">Permuta #{permuta.id}</p>
            <p className="text-sm text-gray-600 mt-1">
              Solicitante: {permuta.requesterName}
            </p>
            <p className="text-sm text-gray-600">
              Substituto: {permuta.substituteName || 'A definir'}
            </p>
          </div>
        </div>
      </div>

      <button
        onClick={handleDownloadPDF}
        disabled={isDownloading}
        className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-medium rounded-lg transition-colors"
      >
        {isDownloading ? (
          <>
            <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
            Baixando...
          </>
        ) : (
          <>
            <Download className="w-5 h-5" />
            Baixar PDF
          </>
        )}
      </button>

      <div className="flex justify-end">
        <button
          onClick={() => setCurrentStep(2)}
          className="flex items-center gap-2 px-6 py-2 text-blue-600 hover:text-blue-700 font-medium transition-colors"
        >
          Próximo
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>
    </div>
  );

  // Render Step 2: Open Gov.br Assinador
  const renderStep2 = () => (
    <div className="space-y-6">
      <div className="text-center">
        <div className="inline-flex items-center justify-center w-16 h-16 bg-green-100 rounded-full mb-4">
          <ExternalLink className="w-8 h-8 text-green-600" />
        </div>
        <h3 className="text-xl font-semibold text-gray-900 mb-2">
          Assinar Digitalmente
        </h3>
        <p className="text-gray-600">
          Use o Assinador Gov.br para assinar o documento com seu certificado digital.
        </p>
      </div>

      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <div className="flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-blue-600 mt-0.5" />
          <div className="flex-1 text-sm text-blue-900">
            <p className="font-medium mb-1">Instruções:</p>
            <ol className="list-decimal list-inside space-y-1 text-blue-800">
              <li>Clique no botão abaixo para abrir o Assinador Gov.br</li>
              <li>Faça upload do PDF que você baixou na etapa anterior</li>
              <li>Assine o documento com seu certificado digital</li>
              <li>Baixe o documento assinado (arquivo .pdf ou .p7s)</li>
              <li>Retorne aqui e faça upload do documento assinado</li>
            </ol>
          </div>
        </div>
      </div>

      <button
        onClick={handleOpenAssinador}
        className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-green-600 hover:bg-green-700 text-white font-medium rounded-lg transition-colors"
      >
        <ExternalLink className="w-5 h-5" />
        Abrir Assinador Gov.br
      </button>

      <div className="flex justify-between">
        <button
          onClick={() => setCurrentStep(1)}
          className="flex items-center gap-2 px-6 py-2 text-gray-600 hover:text-gray-700 font-medium transition-colors"
        >
          <ChevronLeft className="w-5 h-5" />
          Voltar
        </button>
        <button
          onClick={() => setCurrentStep(3)}
          className="flex items-center gap-2 px-6 py-2 text-blue-600 hover:text-blue-700 font-medium transition-colors"
        >
          Próximo
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>
    </div>
  );

  // Render Step 3: Upload Signed Document
  const renderStep3 = () => (
    <div className="space-y-6">
      <div className="text-center">
        <div className="inline-flex items-center justify-center w-16 h-16 bg-purple-100 rounded-full mb-4">
          <Upload className="w-8 h-8 text-purple-600" />
        </div>
        <h3 className="text-xl font-semibold text-gray-900 mb-2">
          Enviar Documento Assinado
        </h3>
        <p className="text-gray-600">
          Faça upload do documento assinado digitalmente para concluir o processo.
        </p>
      </div>

      {/* File Upload Area */}
      <div className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center hover:border-blue-400 transition-colors">
        <input
          type="file"
          id="file-upload"
          accept=".pdf,.p7s"
          onChange={handleFileSelect}
          className="hidden"
          disabled={isUploading || uploadSuccess}
        />
        <label
          htmlFor="file-upload"
          className={`cursor-pointer ${isUploading || uploadSuccess ? 'opacity-50 cursor-not-allowed' : ''}`}
        >
          <Upload className="w-12 h-12 text-gray-400 mx-auto mb-3" />
          <p className="text-gray-700 font-medium mb-1">
            Clique para selecionar o arquivo
          </p>
          <p className="text-sm text-gray-500">
            Formatos aceitos: PDF, P7S (máx. 10MB)
          </p>
        </label>
      </div>

      {/* Selected File Info */}
      {selectedFile && (
        <div className="bg-green-50 border border-green-200 rounded-lg p-4">
          <div className="flex items-center gap-3">
            <CheckCircle className="w-5 h-5 text-green-600" />
            <div className="flex-1">
              <p className="font-medium text-green-900">{selectedFile.name}</p>
              <p className="text-sm text-green-700">
                {formatFileSize(selectedFile.size)}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Upload Error */}
      {uploadError && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <div className="flex items-center gap-3">
            <AlertCircle className="w-5 h-5 text-red-600" />
            <p className="text-red-800">{uploadError}</p>
          </div>
        </div>
      )}

      {/* Success Message */}
      {uploadSuccess && (
        <div className="bg-green-50 border border-green-200 rounded-lg p-4 animate-fadeIn">
          <div className="flex items-center gap-3">
            <CheckCircle className="w-5 h-5 text-green-600" />
            <p className="text-green-800 font-medium">
              Documento enviado com sucesso!
            </p>
          </div>
        </div>
      )}

      {/* Action Buttons */}
      <div className="flex justify-between">
        <button
          onClick={() => setCurrentStep(2)}
          disabled={isUploading || uploadSuccess}
          className="flex items-center gap-2 px-6 py-2 text-gray-600 hover:text-gray-700 disabled:opacity-50 disabled:cursor-not-allowed font-medium transition-colors"
        >
          <ChevronLeft className="w-5 h-5" />
          Voltar
        </button>
        <button
          onClick={handleUploadDocument}
          disabled={!selectedFile || isUploading || uploadSuccess}
          className="flex items-center gap-2 px-6 py-3 bg-purple-600 hover:bg-purple-700 disabled:bg-gray-400 disabled:cursor-not-allowed text-white font-medium rounded-lg transition-colors"
        >
          {isUploading ? (
            <>
              <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
              Enviando...
            </>
          ) : uploadSuccess ? (
            <>
              <CheckCircle className="w-5 h-5" />
              Concluído
            </>
          ) : (
            <>
              <Upload className="w-5 h-5" />
              Enviar Documento
            </>
          )}
        </button>
      </div>
    </div>
  );

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <h2 className="text-2xl font-bold text-gray-900">
            Fluxo de Assinatura
          </h2>
          <button
            onClick={onCancel}
            disabled={isUploading || uploadSuccess}
            className="text-gray-400 hover:text-gray-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6">
          {/* Progress Indicator */}
          {renderStepIndicator()}

          {/* Step Content */}
          {currentStep === 1 && renderStep1()}
          {currentStep === 2 && renderStep2()}
          {currentStep === 3 && renderStep3()}
        </div>
      </div>
    </div>
  );
};
