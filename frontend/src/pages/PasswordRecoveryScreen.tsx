/**
 * Password Recovery Screen Component
 * Handles password recovery with RG, CPF, and matricula verification
 * Requirements: 2.4
 */

import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { authAPI } from '../services/api';
import { AlertCircle, CheckCircle, Loader2, Shield, ArrowLeft } from 'lucide-react';
import { AxiosError } from 'axios';
import type { ApiError } from '../types';

interface RecoveryFormData {
  rg: string;
  cpf: string;
  matricula: string;
}

interface RecoveryFormErrors {
  rg?: string;
  cpf?: string;
  matricula?: string;
  general?: string;
}

export const PasswordRecoveryScreen: React.FC = () => {
  const navigate = useNavigate();

  const [formData, setFormData] = useState<RecoveryFormData>({
    rg: '',
    cpf: '',
    matricula: '',
  });

  const [errors, setErrors] = useState<RecoveryFormErrors>({});
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [temporaryPassword, setTemporaryPassword] = useState<string>('');

  /**
   * Validate form fields
   */
  const validateForm = (): boolean => {
    const newErrors: RecoveryFormErrors = {};

    if (!formData.rg.trim()) {
      newErrors.rg = 'RG é obrigatório';
    }

    if (!formData.cpf.trim()) {
      newErrors.cpf = 'CPF é obrigatório';
    } else if (formData.cpf.replace(/\D/g, '').length !== 11) {
      newErrors.cpf = 'CPF deve ter 11 dígitos';
    }

    if (!formData.matricula.trim()) {
      newErrors.matricula = 'Matrícula é obrigatória';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  /**
   * Handle form submission
   */
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    setErrors({});

    if (!validateForm()) {
      return;
    }

    setIsLoading(true);

    try {
      const response = await authAPI.recoverPassword({
        rg: formData.rg.trim(),
        cpf: formData.cpf.replace(/\D/g, ''),
        matricula: formData.matricula.trim(),
      });

      setTemporaryPassword(response.temporaryPassword);
      setIsSuccess(true);
    } catch (error) {
      console.error('Password recovery error:', error);

      if (error instanceof AxiosError) {
        const apiError = error.response?.data as ApiError;

        if (error.response?.status === 404) {
          setErrors({
            general: 'Dados não encontrados. Verifique as informações e tente novamente.',
          });
        } else if (error.response?.status === 400) {
          setErrors({
            general: apiError?.message || 'Dados inválidos. Verifique as informações.',
          });
        } else {
          setErrors({
            general: apiError?.message || 'Erro ao recuperar senha. Tente novamente.',
          });
        }
      } else {
        setErrors({
          general: 'Erro de conexão. Verifique sua internet e tente novamente.',
        });
      }
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * Handle input changes
   */
  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));

    if (errors[name as keyof RecoveryFormErrors]) {
      setErrors((prev) => ({
        ...prev,
        [name]: undefined,
      }));
    }
  };

  /**
   * Handle back to login
   */
  const handleBackToLogin = () => {
    navigate('/login');
  };

  if (isSuccess) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-red-600 via-red-700 to-red-900 flex items-center justify-center px-4 py-8">
        <div className="w-full max-w-md">
          <div className="bg-white rounded-2xl shadow-2xl p-8">
            <div className="text-center mb-6">
              <div className="inline-flex items-center justify-center w-16 h-16 bg-green-100 rounded-full mb-4">
                <CheckCircle className="w-10 h-10 text-green-600" />
              </div>
              <h2 className="text-2xl font-bold text-gray-900 mb-2">
                Senha Recuperada!
              </h2>
              <p className="text-gray-600">
                Sua senha temporária foi gerada com sucesso.
              </p>
            </div>

            <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 mb-6">
              <p className="text-sm text-gray-600 mb-2">Senha temporária:</p>
              <p className="text-2xl font-mono font-bold text-gray-900 text-center tracking-wider">
                {temporaryPassword}
              </p>
            </div>

            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 mb-6">
              <p className="text-sm text-yellow-800">
                <strong>Importante:</strong> Anote esta senha. Você será solicitado a
                alterá-la no primeiro login.
              </p>
            </div>

            <button
              onClick={handleBackToLogin}
              className="w-full py-3 px-4 bg-red-600 hover:bg-red-700 text-white rounded-lg font-semibold transition-all duration-200 active:scale-95"
            >
              Ir para Login
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-red-600 via-red-700 to-red-900 flex items-center justify-center px-4 py-8">
      <div className="w-full max-w-md">
        {/* Logo and Title */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-20 h-20 bg-white rounded-full shadow-lg mb-4">
            <Shield className="w-12 h-12 text-red-600" />
          </div>
          <h1 className="text-4xl font-bold text-white mb-2">Recuperar Senha</h1>
          <p className="text-red-100 text-lg">Preencha os dados para continuar</p>
        </div>

        {/* Recovery Form Card */}
        <div className="bg-white rounded-2xl shadow-2xl p-8">
          <Link
            to="/login"
            className="inline-flex items-center gap-2 text-sm text-gray-600 hover:text-gray-900 mb-6 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Voltar para login
          </Link>

          {/* General Error Message */}
          {errors.general && (
            <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
              <p className="text-sm text-red-800">{errors.general}</p>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* RG Field */}
            <div>
              <label
                htmlFor="rg"
                className="block text-sm font-medium text-gray-700 mb-2"
              >
                RG
              </label>
              <input
                type="text"
                id="rg"
                name="rg"
                value={formData.rg}
                onChange={handleChange}
                disabled={isLoading}
                className={`w-full px-4 py-3 border rounded-lg focus:ring-2 focus:ring-red-500 focus:border-transparent transition-all ${
                  errors.rg
                    ? 'border-red-300 bg-red-50'
                    : 'border-gray-300 bg-white'
                } ${isLoading ? 'opacity-50 cursor-not-allowed' : ''}`}
                placeholder="Digite seu RG"
                autoFocus
              />
              {errors.rg && (
                <p className="mt-1 text-sm text-red-600">{errors.rg}</p>
              )}
            </div>

            {/* CPF Field */}
            <div>
              <label
                htmlFor="cpf"
                className="block text-sm font-medium text-gray-700 mb-2"
              >
                CPF
              </label>
              <input
                type="text"
                id="cpf"
                name="cpf"
                value={formData.cpf}
                onChange={handleChange}
                disabled={isLoading}
                className={`w-full px-4 py-3 border rounded-lg focus:ring-2 focus:ring-red-500 focus:border-transparent transition-all ${
                  errors.cpf
                    ? 'border-red-300 bg-red-50'
                    : 'border-gray-300 bg-white'
                } ${isLoading ? 'opacity-50 cursor-not-allowed' : ''}`}
                placeholder="Digite seu CPF"
                maxLength={14}
              />
              {errors.cpf && (
                <p className="mt-1 text-sm text-red-600">{errors.cpf}</p>
              )}
            </div>

            {/* Matricula Field */}
            <div>
              <label
                htmlFor="matricula"
                className="block text-sm font-medium text-gray-700 mb-2"
              >
                Matrícula
              </label>
              <input
                type="text"
                id="matricula"
                name="matricula"
                value={formData.matricula}
                onChange={handleChange}
                disabled={isLoading}
                className={`w-full px-4 py-3 border rounded-lg focus:ring-2 focus:ring-red-500 focus:border-transparent transition-all ${
                  errors.matricula
                    ? 'border-red-300 bg-red-50'
                    : 'border-gray-300 bg-white'
                } ${isLoading ? 'opacity-50 cursor-not-allowed' : ''}`}
                placeholder="Digite sua matrícula"
              />
              {errors.matricula && (
                <p className="mt-1 text-sm text-red-600">{errors.matricula}</p>
              )}
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isLoading}
              className={`w-full py-3 px-4 rounded-lg font-semibold text-white transition-all duration-200 flex items-center justify-center gap-2 ${
                isLoading
                  ? 'bg-red-400 cursor-not-allowed'
                  : 'bg-red-600 hover:bg-red-700 active:scale-95'
              }`}
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>Recuperando...</span>
                </>
              ) : (
                <span>Recuperar Senha</span>
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
