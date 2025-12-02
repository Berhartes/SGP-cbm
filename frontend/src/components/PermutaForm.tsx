/**
 * PermutaForm Component
 * Form for creating new permuta requests with validation and preview
 * Requirements: 6.1, 6.3, 6.4, 19.3
 */

import React, { useState, useEffect, useMemo } from 'react';
import { X, Calendar, Users, AlertCircle, CheckCircle, Eye } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { permutasAPI, usersAPI, calendarAPI } from '../services/api';
import type { User, PermutaType } from '../types';

interface PermutaFormProps {
  selectedDate: Date;
  onClose: () => void;
  onSuccess?: () => void;
}

interface FormData {
  dateOut: Date;
  dateIn: Date;
  permutaType: PermutaType;
  substituteId: number | null;
  defineSubstituteLater: boolean;
}

interface FormErrors {
  dateOut?: string;
  dateIn?: string;
  substituteId?: string;
  general?: string;
}

export const PermutaForm: React.FC<PermutaFormProps> = ({
  selectedDate,
  onClose,
  onSuccess,
}) => {
  const { user } = useAuth();
  const [formData, setFormData] = useState<FormData>({
    dateOut: selectedDate,
    dateIn: new Date(selectedDate.getTime() + 24 * 60 * 60 * 1000), // Next day by default
    permutaType: 'servico_24h',
    substituteId: null,
    defineSubstituteLater: false,
  });
  const [errors, setErrors] = useState<FormErrors>({});
  const [availableSubstitutes, setAvailableSubstitutes] = useState<User[]>([]);
  const [isLoadingSubstitutes, setIsLoadingSubstitutes] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [dateAla, setDateAla] = useState<number | null>(null);

  // Fetch ala for the selected date
  useEffect(() => {
    const fetchDateAla = async () => {
      try {
        const dateStr = formData.dateOut.toISOString().split('T')[0];
        const result = await calendarAPI.getAlaForDate(dateStr);
        setDateAla(result.ala);
      } catch (error) {
        console.error('Failed to fetch ala for date:', error);
      }
    };

    if (user?.ala !== 'expediente') {
      fetchDateAla();
    }
  }, [formData.dateOut, user]);

  // Fetch available substitutes
  useEffect(() => {
    const fetchSubstitutes = async () => {
      if (!user || formData.defineSubstituteLater) return;

      setIsLoadingSubstitutes(true);
      try {
        let substitutes: User[] = [];
        
        // For Expediente users, get other Expediente users
        if (user.ala === 'expediente') {
          const allUsers = await usersAPI.getUsersByAla('expediente');
          substitutes = allUsers.filter(u => u.id !== user.id);
        } else {
          // For regular alas, get users from the same ala
          const allUsers = await usersAPI.getUsersByAla(user.ala);
          substitutes = allUsers.filter(u => u.id !== user.id);
        }
        
        setAvailableSubstitutes(substitutes);
      } catch (error) {
        console.error('Failed to fetch substitutes:', error);
        setErrors(prev => ({
          ...prev,
          general: 'Erro ao carregar lista de substitutos',
        }));
      } finally {
        setIsLoadingSubstitutes(false);
      }
    };

    fetchSubstitutes();
  }, [user, formData.defineSubstituteLater]);

  // Validate form
  const validateForm = (): boolean => {
    const newErrors: FormErrors = {};

    // Validate date belongs to user's ala (Requirements 6.2)
    if (user?.ala !== 'expediente' && dateAla !== null) {
      const userAlaNum = parseInt(user?.ala || '0');
      if (dateAla !== userAlaNum) {
        newErrors.dateOut = `A data selecionada pertence à Ala ${dateAla}, mas você está na Ala ${user?.ala}`;
      }
    }

    // Validate dateIn is after dateOut
    if (formData.dateIn <= formData.dateOut) {
      newErrors.dateIn = 'A data de entrada deve ser posterior à data de saída';
    }

    // Validate substitute selection
    if (!formData.defineSubstituteLater && !formData.substituteId) {
      newErrors.substituteId = 'Selecione um substituto ou marque "Definir depois"';
    }

    // Validate substitute is from same ala
    if (formData.substituteId) {
      const substitute = availableSubstitutes.find(s => s.id === formData.substituteId);
      if (substitute && substitute.ala !== user?.ala) {
        newErrors.substituteId = 'O substituto deve ser da mesma ala';
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // Handle form submission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    setIsSubmitting(true);
    setErrors({});

    try {
      const requestData = {
        dateOut: formData.dateOut.toISOString().split('T')[0],
        dateIn: formData.dateIn.toISOString().split('T')[0],
        permutaType: formData.permutaType,
        substituteId: formData.defineSubstituteLater ? undefined : formData.substituteId || undefined,
      };

      await permutasAPI.createPermuta(requestData);
      
      setSuccessMessage('Permuta criada com sucesso!');
      
      // Call success callback after a short delay
      setTimeout(() => {
        if (onSuccess) {
          onSuccess();
        }
        onClose();
      }, 1500);
    } catch (error: any) {
      console.error('Failed to create permuta:', error);
      setErrors({
        general: error.response?.data?.message || 'Erro ao criar permuta. Tente novamente.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  // Get selected substitute details
  const selectedSubstitute = useMemo(() => {
    if (!formData.substituteId) return null;
    return availableSubstitutes.find(s => s.id === formData.substituteId);
  }, [formData.substituteId, availableSubstitutes]);

  // Format date for display
  const formatDate = (date: Date): string => {
    return date.toLocaleDateString('pt-BR', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  if (!user) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <h2 className="text-2xl font-bold text-gray-900">Nova Permuta</h2>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
            aria-label="Fechar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Success Message */}
        {successMessage && (
          <div className="m-6 p-4 bg-green-50 border border-green-200 rounded-lg flex items-center gap-3">
            <CheckCircle className="w-5 h-5 text-green-600" />
            <span className="text-green-800 font-medium">{successMessage}</span>
          </div>
        )}

        {/* General Error */}
        {errors.general && (
          <div className="m-6 p-4 bg-red-50 border border-red-200 rounded-lg flex items-center gap-3">
            <AlertCircle className="w-5 h-5 text-red-600" />
            <span className="text-red-800">{errors.general}</span>
          </div>
        )}

        {/* Form */}
        {!successMessage && (
          <form onSubmit={handleSubmit} className="p-6 space-y-6">
            {/* Date Information */}
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <div className="flex items-center gap-2 mb-2">
                <Calendar className="w-5 h-5 text-blue-600" />
                <h3 className="font-semibold text-blue-900">Informações da Data</h3>
              </div>
              <div className="text-sm text-blue-800 space-y-1">
                <p>
                  <span className="font-medium">Data selecionada:</span> {formatDate(formData.dateOut)}
                </p>
                {user.ala !== 'expediente' && dateAla && (
                  <p>
                    <span className="font-medium">Ala de serviço:</span> Ala {dateAla}
                  </p>
                )}
                {user.ala === 'expediente' && (
                  <p>
                    <span className="font-medium">Tipo de trabalho:</span> Expediente
                  </p>
                )}
              </div>
            </div>

            {/* Permuta Type (Expediente only) */}
            {user.ala === 'expediente' && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Tipo de Permuta *
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setFormData(prev => ({ ...prev, permutaType: 'expediente' }))}
                    className={`p-4 rounded-lg border-2 transition-all ${
                      formData.permutaType === 'expediente'
                        ? 'border-blue-500 bg-blue-50 text-blue-900'
                        : 'border-gray-300 hover:border-gray-400'
                    }`}
                  >
                    <div className="font-semibold">Expediente</div>
                    <div className="text-xs text-gray-600 mt-1">Dia útil</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormData(prev => ({ ...prev, permutaType: 'servico_24h' }))}
                    className={`p-4 rounded-lg border-2 transition-all ${
                      formData.permutaType === 'servico_24h'
                        ? 'border-blue-500 bg-blue-50 text-blue-900'
                        : 'border-gray-300 hover:border-gray-400'
                    }`}
                  >
                    <div className="font-semibold">Serviço 24h</div>
                    <div className="text-xs text-gray-600 mt-1">Plantão mensal</div>
                  </button>
                </div>
              </div>
            )}

            {/* Date Out (Display only, pre-filled) */}
            <div>
              <label htmlFor="dateOut" className="block text-sm font-medium text-gray-700 mb-2">
                Data de Saída (Você sai) *
              </label>
              <input
                id="dateOut"
                type="date"
                value={formData.dateOut.toISOString().split('T')[0]}
                onChange={(e) => {
                  const newDate = new Date(e.target.value + 'T00:00:00');
                  setFormData(prev => ({ ...prev, dateOut: newDate }));
                }}
                className={`w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                  errors.dateOut ? 'border-red-500' : 'border-gray-300'
                }`}
              />
              {errors.dateOut && (
                <p className="mt-1 text-sm text-red-600">{errors.dateOut}</p>
              )}
            </div>

            {/* Date In */}
            <div>
              <label htmlFor="dateIn" className="block text-sm font-medium text-gray-700 mb-2">
                Data de Entrada (Substituto entra) *
              </label>
              <input
                id="dateIn"
                type="date"
                value={formData.dateIn.toISOString().split('T')[0]}
                onChange={(e) => {
                  const newDate = new Date(e.target.value + 'T00:00:00');
                  setFormData(prev => ({ ...prev, dateIn: newDate }));
                }}
                className={`w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                  errors.dateIn ? 'border-red-500' : 'border-gray-300'
                }`}
              />
              {errors.dateIn && (
                <p className="mt-1 text-sm text-red-600">{errors.dateIn}</p>
              )}
            </div>

            {/* Define Substitute Later Checkbox */}
            <div className="flex items-center gap-3 p-4 bg-gray-50 rounded-lg">
              <input
                type="checkbox"
                id="defineSubstituteLater"
                checked={formData.defineSubstituteLater}
                onChange={(e) => {
                  setFormData(prev => ({
                    ...prev,
                    defineSubstituteLater: e.target.checked,
                    substituteId: e.target.checked ? null : prev.substituteId,
                  }));
                }}
                className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
              />
              <label htmlFor="defineSubstituteLater" className="text-sm text-gray-700 cursor-pointer">
                Definir substituto depois (permuta ficará pendente no quadro geral)
              </label>
            </div>

            {/* Substitute Selection */}
            {!formData.defineSubstituteLater && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  <div className="flex items-center gap-2">
                    <Users className="w-4 h-4" />
                    <span>Selecionar Substituto *</span>
                  </div>
                </label>
                
                {isLoadingSubstitutes ? (
                  <div className="text-center py-4 text-gray-500">
                    Carregando substitutos...
                  </div>
                ) : availableSubstitutes.length === 0 ? (
                  <div className="p-4 bg-yellow-50 border border-yellow-200 rounded-lg text-yellow-800 text-sm">
                    Nenhum substituto disponível na sua ala. Marque "Definir depois" para criar a permuta.
                  </div>
                ) : (
                  <select
                    value={formData.substituteId || ''}
                    onChange={(e) => {
                      setFormData(prev => ({
                        ...prev,
                        substituteId: e.target.value ? parseInt(e.target.value) : null,
                      }));
                    }}
                    className={`w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                      errors.substituteId ? 'border-red-500' : 'border-gray-300'
                    }`}
                  >
                    <option value="">Selecione um substituto...</option>
                    {availableSubstitutes.map((substitute) => (
                      <option key={substitute.id} value={substitute.id}>
                        {substitute.name} - RG: {substitute.rg} - Ala {substitute.ala}
                      </option>
                    ))}
                  </select>
                )}
                
                {errors.substituteId && (
                  <p className="mt-1 text-sm text-red-600">{errors.substituteId}</p>
                )}
              </div>
            )}

            {/* Preview Button */}
            {!showPreview && (
              <button
                type="button"
                onClick={() => {
                  if (validateForm()) {
                    setShowPreview(true);
                  }
                }}
                className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg transition-colors"
              >
                <Eye className="w-4 h-4" />
                Visualizar Resumo
              </button>
            )}

            {/* Preview Section */}
            {showPreview && (
              <div className="border-2 border-blue-200 rounded-lg p-4 bg-blue-50">
                <h3 className="font-semibold text-blue-900 mb-3 flex items-center gap-2">
                  <Eye className="w-5 h-5" />
                  Resumo da Permuta
                </h3>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-gray-600">Solicitante:</span>
                    <span className="font-medium text-gray-900">{user.name}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">RG:</span>
                    <span className="font-medium text-gray-900">{user.rg}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Ala:</span>
                    <span className="font-medium text-gray-900">
                      {user.ala === 'expediente' ? 'Expediente' : `Ala ${user.ala}`}
                    </span>
                  </div>
                  {user.ala === 'expediente' && (
                    <div className="flex justify-between">
                      <span className="text-gray-600">Tipo:</span>
                      <span className="font-medium text-gray-900">
                        {formData.permutaType === 'expediente' ? 'Expediente' : 'Serviço 24h'}
                      </span>
                    </div>
                  )}
                  <div className="border-t border-blue-200 my-2"></div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Data de Saída:</span>
                    <span className="font-medium text-gray-900">
                      {formData.dateOut.toLocaleDateString('pt-BR')}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Data de Entrada:</span>
                    <span className="font-medium text-gray-900">
                      {formData.dateIn.toLocaleDateString('pt-BR')}
                    </span>
                  </div>
                  <div className="border-t border-blue-200 my-2"></div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Substituto:</span>
                    <span className="font-medium text-gray-900">
                      {formData.defineSubstituteLater
                        ? 'A definir'
                        : selectedSubstitute?.name || 'Não selecionado'}
                    </span>
                  </div>
                  {selectedSubstitute && (
                    <div className="flex justify-between">
                      <span className="text-gray-600">RG do Substituto:</span>
                      <span className="font-medium text-gray-900">{selectedSubstitute.rg}</span>
                    </div>
                  )}
                  <div className="border-t border-blue-200 my-2"></div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Status Inicial:</span>
                    <span className="font-medium text-gray-900">
                      {formData.defineSubstituteLater
                        ? 'Pendente de Substituto'
                        : 'Aguardando Assinatura Solicitante'}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowPreview(false)}
                  className="mt-3 text-sm text-blue-600 hover:text-blue-700"
                >
                  Editar informações
                </button>
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex gap-3 pt-4 border-t border-gray-200">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
                disabled={isSubmitting}
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed"
              >
                {isSubmitting ? 'Criando...' : 'Criar Permuta'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
