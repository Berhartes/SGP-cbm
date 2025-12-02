/**
 * Login Screen Component
 * Handles user authentication with RG and password
 * Requirements: 1.1, 1.2, 2.1
 */

import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { PasswordChangeModal } from '../components/PasswordChangeModal';
import { AlertCircle, Loader2, Shield } from 'lucide-react';
import { AxiosError } from 'axios';
import type { ApiError } from '../types';

interface LoginFormData {
  rg: string;
  password: string;
}

interface LoginFormErrors {
  rg?: string;
  password?: string;
  general?: string;
}

export const LoginScreen: React.FC = () => {
  const navigate = useNavigate();
  const { login, isAuthenticated, user } = useAuth();

  const [formData, setFormData] = useState<LoginFormData>({
    rg: '',
    password: '',
  });

  const [errors, setErrors] = useState<LoginFormErrors>({});
  const [isLoading, setIsLoading] = useState(false);
  const [isVisible, setIsVisible] = useState(false);
  const [showPasswordChangeModal, setShowPasswordChangeModal] = useState(false);

  // Entrance animation
  useEffect(() => {
    setIsVisible(true);
  }, []);

  // Redirect if already authenticated or show password change modal
  useEffect(() => {
    if (isAuthenticated && user) {
      // Check if first login to show password change modal (Requirement 2.1)
      if (user.isFirstLogin) {
        setShowPasswordChangeModal(true);
      } else {
        navigate('/dashboard', { replace: true });
      }
    }
  }, [isAuthenticated, user, navigate]);

  /**
   * Validate form fields
   * Requirements: 1.1, 1.2
   */
  const validateForm = (): boolean => {
    const newErrors: LoginFormErrors = {};

    // Validate RG
    if (!formData.rg.trim()) {
      newErrors.rg = 'RG é obrigatório';
    } else if (formData.rg.trim().length < 4) {
      newErrors.rg = 'RG deve ter pelo menos 4 caracteres';
    }

    // Validate password
    if (!formData.password) {
      newErrors.password = 'Senha é obrigatória';
    } else if (formData.password.length < 4) {
      newErrors.password = 'Senha deve ter pelo menos 4 caracteres';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  /**
   * Handle form submission
   * Requirements: 1.1, 1.2, 1.3
   */
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Clear previous errors
    setErrors({});

    // Validate form
    if (!validateForm()) {
      return;
    }

    setIsLoading(true);

    try {
      // Attempt login
      await login({
        rg: formData.rg.trim(),
        password: formData.password,
      });

      // Navigation is handled by useEffect after successful login
    } catch (error) {
      console.error('Login error:', error);

      // Handle different error types
      // Check for Axios error by looking for response property
      if (error && typeof error === 'object' && 'response' in error) {
        const axiosError = error as AxiosError<ApiError>;
        const apiError = axiosError.response?.data;

        if (axiosError.response?.status === 401) {
          // Invalid credentials (Requirement 1.2)
          setErrors({
            general: apiError?.message || 'RG ou senha inválidos',
          });
        } else if (axiosError.response?.status === 423) {
          // Account locked (Requirement 1.3)
          setErrors({
            general:
              apiError?.message ||
              'Conta bloqueada temporariamente após 3 tentativas falhas. Tente novamente em 15 minutos.',
          });
        } else if (axiosError.response?.status === 429) {
          // Rate limiting
          setErrors({
            general: 'Muitas tentativas. Por favor, aguarde alguns minutos.',
          });
        } else {
          setErrors({
            general: apiError?.message || 'Erro ao fazer login. Tente novamente.',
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

    // Clear field-specific error when user starts typing
    if (errors[name as keyof LoginFormErrors]) {
      setErrors((prev) => ({
        ...prev,
        [name]: undefined,
      }));
    }
  };

  /**
   * Handle password change success
   * User will be logged out and redirected to login
   */
  const handlePasswordChangeSuccess = () => {
    setShowPasswordChangeModal(false);
    // User is automatically logged out after password change (Requirement 2.5)
    // They will be redirected to login screen
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-red-600 via-red-700 to-red-900 flex items-center justify-center px-4 py-8">
      <div
        className={`w-full max-w-md transition-all duration-700 transform ${
          isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
        }`}
      >
        {/* Logo and Title */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-20 h-20 bg-white rounded-full shadow-lg mb-4">
            <Shield className="w-12 h-12 text-red-600" />
          </div>
          <h1 className="text-4xl font-bold text-white mb-2">SGP Bombeiros</h1>
          <p className="text-red-100 text-lg">Sistema de Gestão de Permutas</p>
        </div>

        {/* Login Form Card */}
        <div className="bg-white rounded-2xl shadow-2xl p-8">
          <h2 className="text-2xl font-bold text-gray-900 mb-6 text-center">
            Entrar no Sistema
          </h2>

          {/* General Error Message */}
          {errors.general && (
            <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg flex items-start gap-3 animate-shake">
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
                autoComplete="username"
                autoFocus
              />
              {errors.rg && (
                <p className="mt-1 text-sm text-red-600">{errors.rg}</p>
              )}
            </div>

            {/* Password Field */}
            <div>
              <label
                htmlFor="password"
                className="block text-sm font-medium text-gray-700 mb-2"
              >
                Senha
              </label>
              <input
                type="password"
                id="password"
                name="password"
                value={formData.password}
                onChange={handleChange}
                disabled={isLoading}
                className={`w-full px-4 py-3 border rounded-lg focus:ring-2 focus:ring-red-500 focus:border-transparent transition-all ${
                  errors.password
                    ? 'border-red-300 bg-red-50'
                    : 'border-gray-300 bg-white'
                } ${isLoading ? 'opacity-50 cursor-not-allowed' : ''}`}
                placeholder="Digite sua senha"
                autoComplete="current-password"
              />
              {errors.password && (
                <p className="mt-1 text-sm text-red-600">{errors.password}</p>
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
                  <span>Entrando...</span>
                </>
              ) : (
                <span>Entrar</span>
              )}
            </button>
          </form>

          {/* Password Recovery Link */}
          <div className="mt-6 text-center">
            <Link
              to="/recover-password"
              className="text-sm text-red-600 hover:text-red-700 hover:underline transition-colors"
            >
              Esqueceu sua senha?
            </Link>
          </div>

          {/* First Login Info */}
          <div className="mt-6 pt-6 border-t border-gray-200">
            <p className="text-xs text-gray-500 text-center">
              <strong>Primeiro acesso?</strong> Use seu RG e CPF como senha.
              <br />
              Você será solicitado a alterar sua senha após o login.
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="mt-8 text-center">
          <p className="text-sm text-red-100">
            Corpo de Bombeiros Militar do Estado do Rio de Janeiro
          </p>
        </div>
      </div>

      {/* Password Change Modal (forced on first login) */}
      <PasswordChangeModal
        isOpen={showPasswordChangeModal}
        onClose={() => setShowPasswordChangeModal(false)}
        isForced={user?.isFirstLogin || false}
        onSuccess={handlePasswordChangeSuccess}
      />
    </div>
  );
};
