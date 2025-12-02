/**
 * PermutaList Component
 * Displays list of permutas with filtering, status badges, and action buttons
 * Requirements: 7.1, 11.3, 11.4, 11.5, 16.4
 */

import React, { useState, useEffect, useMemo } from 'react';
import {
  Calendar,
  User,
  Clock,
  CheckCircle,
  XCircle,
  AlertCircle,
  FileText,
  Filter,
  ChevronDown,
  ChevronUp,
  Download,
  Upload,
  UserCheck,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { permutasAPI } from '../services/api';
import { SignatureFlow } from './SignatureFlow';
import type { Permuta, PermutaStatus, FilterOptions } from '../types';

interface PermutaListProps {
  onRefresh?: () => void;
  initialFilters?: Partial<FilterOptions>;
}

export const PermutaList: React.FC<PermutaListProps> = ({
  onRefresh,
  initialFilters = {},
}) => {
  const { user } = useAuth();
  const [permutas, setPermutas] = useState<Permuta[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [signatureFlowPermuta, setSignatureFlowPermuta] = useState<Permuta | null>(null);
  
  // Filters
  const [filters, setFilters] = useState<FilterOptions>({
    scope: 'minhas',
    ...initialFilters,
  });
  const [showFilters, setShowFilters] = useState(false);
  const [selectedMonth, setSelectedMonth] = useState<string>('');
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [selectedStatus, setSelectedStatus] = useState<PermutaStatus | ''>('');

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  // Fetch permutas
  const fetchPermutas = async () => {
    if (!user) return;

    setIsLoading(true);
    setError(null);

    try {
      const apiFilters: any = {};

      // Apply scope filter (Requirements 11.3, 7.1)
      if (filters.scope === 'minhas') {
        // "Minhas Permutas" - show where user is requester or substitute
        apiFilters.scope = 'minhas';
      } else if (filters.scope === 'geral') {
        // "Quadro Geral" - show all permutas or only pending
        apiFilters.scope = 'todas';
      }

      // Apply date filter (Requirements 11.1)
      if (selectedDate) {
        apiFilters.dateOut = selectedDate;
      }

      // Apply month filter (Requirements 11.2)
      if (selectedMonth) {
        const [year, month] = selectedMonth.split('-');
        apiFilters.year = parseInt(year);
        apiFilters.month = parseInt(month);
      }

      // Apply status filter
      if (selectedStatus) {
        apiFilters.status = selectedStatus;
      }

      const data = await permutasAPI.getPermutas(apiFilters);
      setPermutas(data);
    } catch (err: any) {
      console.error('Failed to fetch permutas:', err);
      setError(err.response?.data?.message || 'Erro ao carregar permutas');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchPermutas();
  }, [user, filters.scope, selectedDate, selectedMonth, selectedStatus]);

  // Filter permutas for "Quadro Geral" to show only pending (Requirements 7.1)
  const filteredPermutas = useMemo(() => {
    if (filters.scope === 'geral') {
      // Show only "Pendente de Substituto" in Quadro Geral
      return permutas.filter(p => p.status === 'Pendente de Substituto');
    }
    return permutas;
  }, [permutas, filters.scope]);

  // Paginate permutas
  const paginatedPermutas = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    const endIndex = startIndex + itemsPerPage;
    return filteredPermutas.slice(startIndex, endIndex);
  }, [filteredPermutas, currentPage]);

  const totalPages = Math.ceil(filteredPermutas.length / itemsPerPage);

  // Check if permuta needs user action (Requirements 16.4)
  const needsAction = (permuta: Permuta): boolean => {
    if (!user) return false;

    // Requester needs to sign
    if (
      permuta.requesterId === user.id &&
      permuta.status === 'Aguardando Assinatura Solicitante'
    ) {
      return true;
    }

    // Substitute needs to sign
    if (
      permuta.substituteId === user.id &&
      permuta.status === 'Aguardando Assinatura Substituto'
    ) {
      return true;
    }

    // Escalante needs to homologate
    if (
      (user.role === 'admin' || user.role === 'superadmin') &&
      permuta.status === 'Aguardando Homologação'
    ) {
      return true;
    }

    return false;
  };

  // Get status badge styling
  const getStatusBadge = (status: PermutaStatus) => {
    const badges: Record<PermutaStatus, { color: string; icon: React.ReactNode; text: string }> = {
      'Pendente de Substituto': {
        color: 'bg-yellow-100 text-yellow-800 border-yellow-300',
        icon: <AlertCircle className="w-4 h-4" />,
        text: 'Pendente de Substituto',
      },
      'Aguardando Assinatura Solicitante': {
        color: 'bg-blue-100 text-blue-800 border-blue-300',
        icon: <FileText className="w-4 h-4" />,
        text: 'Aguardando Assinatura Solicitante',
      },
      'Aguardando Assinatura Substituto': {
        color: 'bg-purple-100 text-purple-800 border-purple-300',
        icon: <FileText className="w-4 h-4" />,
        text: 'Aguardando Assinatura Substituto',
      },
      'Aguardando Homologação': {
        color: 'bg-orange-100 text-orange-800 border-orange-300',
        icon: <Clock className="w-4 h-4" />,
        text: 'Aguardando Homologação',
      },
      'Homologado': {
        color: 'bg-green-100 text-green-800 border-green-300',
        icon: <CheckCircle className="w-4 h-4" />,
        text: 'Homologado',
      },
      'Cancelado': {
        color: 'bg-red-100 text-red-800 border-red-300',
        icon: <XCircle className="w-4 h-4" />,
        text: 'Cancelado',
      },
    };

    const badge = badges[status];
    return (
      <span
        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium border ${badge.color}`}
      >
        {badge.icon}
        {badge.text}
      </span>
    );
  };

  // Handle volunteer action
  const handleVolunteer = async (permutaId: number) => {
    try {
      await permutasAPI.volunteerAsSubstitute(permutaId);
      fetchPermutas();
      if (onRefresh) onRefresh();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Erro ao se voluntariar');
    }
  };

  // Handle homologate action
  const handleHomologate = async (permutaId: number) => {
    if (!confirm('Deseja homologar esta permuta?')) return;

    try {
      await permutasAPI.homologatePermuta(permutaId);
      fetchPermutas();
      if (onRefresh) onRefresh();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Erro ao homologar permuta');
    }
  };

  // Handle download document
  const handleDownloadDocument = async (permutaId: number) => {
    try {
      const blob = await permutasAPI.downloadDocument(permutaId);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `permuta-${permutaId}.pdf`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (err: any) {
      alert(err.response?.data?.message || 'Erro ao baixar documento');
    }
  };

  // Format date
  const formatDate = (date: Date | string): string => {
    const d = typeof date === 'string' ? new Date(date) : date;
    return d.toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  };

  // Clear all filters
  const clearFilters = () => {
    setSelectedDate('');
    setSelectedMonth('');
    setSelectedStatus('');
  };

  if (!user) return null;

  return (
    <div className="space-y-4">
      {/* Header with Scope Toggle */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="flex gap-2">
          <button
            onClick={() => setFilters(prev => ({ ...prev, scope: 'minhas' }))}
            className={`px-4 py-2 rounded-lg font-medium transition-colors ${
              filters.scope === 'minhas'
                ? 'bg-blue-600 text-white'
                : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
            }`}
          >
            Minhas Permutas
          </button>
          <button
            onClick={() => setFilters(prev => ({ ...prev, scope: 'geral' }))}
            className={`px-4 py-2 rounded-lg font-medium transition-colors ${
              filters.scope === 'geral'
                ? 'bg-blue-600 text-white'
                : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
            }`}
          >
            Quadro Geral
          </button>
        </div>

        <button
          onClick={() => setShowFilters(!showFilters)}
          className="flex items-center gap-2 px-4 py-2 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors"
        >
          <Filter className="w-4 h-4" />
          Filtros
          {showFilters ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>
      </div>

      {/* Filters Panel */}
      {showFilters && (
        <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 space-y-4 animate-fadeIn">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {/* Date Filter */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Data Específica
              </label>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {/* Month Filter */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Mês
              </label>
              <input
                type="month"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {/* Status Filter */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Status
              </label>
              <select
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value as PermutaStatus | '')}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">Todos</option>
                <option value="Pendente de Substituto">Pendente de Substituto</option>
                <option value="Aguardando Assinatura Solicitante">Aguardando Assinatura Solicitante</option>
                <option value="Aguardando Assinatura Substituto">Aguardando Assinatura Substituto</option>
                <option value="Aguardando Homologação">Aguardando Homologação</option>
                <option value="Homologado">Homologado</option>
                <option value="Cancelado">Cancelado</option>
              </select>
            </div>
          </div>

          {/* Active Filters Indicator */}
          {(selectedDate || selectedMonth || selectedStatus) && (
            <div className="flex items-center justify-between pt-2 border-t border-gray-300">
              <span className="text-sm text-gray-600">
                Filtros ativos: {[selectedDate && 'Data', selectedMonth && 'Mês', selectedStatus && 'Status'].filter(Boolean).join(', ')}
              </span>
              <button
                onClick={clearFilters}
                className="text-sm text-blue-600 hover:text-blue-700 font-medium"
              >
                Limpar filtros
              </button>
            </div>
          )}
        </div>
      )}

      {/* Loading State */}
      {isLoading && (
        <div className="text-center py-12">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
          <p className="mt-2 text-gray-600">Carregando permutas...</p>
        </div>
      )}

      {/* Error State */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 flex items-center gap-3">
          <AlertCircle className="w-5 h-5 text-red-600" />
          <span className="text-red-800">{error}</span>
        </div>
      )}

      {/* Empty State */}
      {!isLoading && !error && filteredPermutas.length === 0 && (
        <div className="text-center py-12 bg-gray-50 rounded-lg border border-gray-200">
          <Calendar className="w-12 h-12 text-gray-400 mx-auto mb-3" />
          <p className="text-gray-600 font-medium">Nenhuma permuta encontrada</p>
          <p className="text-sm text-gray-500 mt-1">
            {filters.scope === 'minhas'
              ? 'Você ainda não tem permutas criadas ou atribuídas'
              : 'Não há permutas pendentes de substituto no momento'}
          </p>
        </div>
      )}

      {/* Permutas List */}
      {!isLoading && !error && paginatedPermutas.length > 0 && (
        <div className="space-y-3">
          {paginatedPermutas.map((permuta) => (
            <div
              key={permuta.id}
              className={`bg-white border-2 rounded-lg shadow-sm transition-all hover:shadow-md ${
                needsAction(permuta)
                  ? 'border-orange-300 bg-orange-50'
                  : 'border-gray-200'
              }`}
            >
              {/* Card Header */}
              <div className="p-4">
                <div className="flex flex-col sm:flex-row justify-between items-start gap-3">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      <span className="text-sm font-mono text-gray-500">#{permuta.id}</span>
                      {getStatusBadge(permuta.status)}
                      {needsAction(permuta) && (
                        <span className="inline-flex items-center gap-1 px-2 py-1 bg-orange-100 text-orange-800 text-xs font-medium rounded-full border border-orange-300">
                          <AlertCircle className="w-3 h-3" />
                          Ação Necessária
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                      <div className="flex items-center gap-2">
                        <User className="w-4 h-4 text-gray-400" />
                        <span className="text-gray-600">Solicitante:</span>
                        <span className="font-medium text-gray-900">{permuta.requesterName}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <UserCheck className="w-4 h-4 text-gray-400" />
                        <span className="text-gray-600">Substituto:</span>
                        <span className="font-medium text-gray-900">
                          {permuta.substituteName || 'A definir'}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Calendar className="w-4 h-4 text-gray-400" />
                        <span className="text-gray-600">Saída:</span>
                        <span className="font-medium text-gray-900">{formatDate(permuta.dateOut)}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Calendar className="w-4 h-4 text-gray-400" />
                        <span className="text-gray-600">Entrada:</span>
                        <span className="font-medium text-gray-900">{formatDate(permuta.dateIn)}</span>
                      </div>
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex flex-wrap gap-2">
                    {/* Volunteer Button (Quadro Geral) */}
                    {filters.scope === 'geral' &&
                      permuta.status === 'Pendente de Substituto' &&
                      permuta.requesterId !== user.id && (
                        <button
                          onClick={() => handleVolunteer(permuta.id)}
                          className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-sm rounded-lg transition-colors flex items-center gap-1.5"
                        >
                          <UserCheck className="w-4 h-4" />
                          Voluntariar
                        </button>
                      )}

                    {/* Sign Button */}
                    {((permuta.requesterId === user.id &&
                      permuta.status === 'Aguardando Assinatura Solicitante') ||
                      (permuta.substituteId === user.id &&
                        permuta.status === 'Aguardando Assinatura Substituto')) && (
                      <button
                        onClick={() => setSignatureFlowPermuta(permuta)}
                        className="px-3 py-1.5 bg-green-600 hover:bg-green-700 text-white text-sm rounded-lg transition-colors flex items-center gap-1.5"
                      >
                        <Upload className="w-4 h-4" />
                        Assinar
                      </button>
                    )}

                    {/* Homologate Button (Escalante) */}
                    {(user.role === 'admin' || user.role === 'superadmin') &&
                      permuta.status === 'Aguardando Homologação' && (
                        <button
                          onClick={() => handleHomologate(permuta.id)}
                          className="px-3 py-1.5 bg-purple-600 hover:bg-purple-700 text-white text-sm rounded-lg transition-colors flex items-center gap-1.5"
                        >
                          <CheckCircle className="w-4 h-4" />
                          Homologar
                        </button>
                      )}

                    {/* Download Document Button */}
                    {permuta.documentUrl && (
                      <button
                        onClick={() => handleDownloadDocument(permuta.id)}
                        className="px-3 py-1.5 bg-gray-600 hover:bg-gray-700 text-white text-sm rounded-lg transition-colors flex items-center gap-1.5"
                      >
                        <Download className="w-4 h-4" />
                        PDF
                      </button>
                    )}

                    {/* Expand/Collapse Button */}
                    <button
                      onClick={() => setExpandedId(expandedId === permuta.id ? null : permuta.id)}
                      className="px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 text-sm rounded-lg transition-colors"
                    >
                      {expandedId === permuta.id ? (
                        <ChevronUp className="w-4 h-4" />
                      ) : (
                        <ChevronDown className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>
              </div>

              {/* Expanded Details */}
              {expandedId === permuta.id && (
                <div className="border-t border-gray-200 p-4 bg-gray-50 animate-fadeIn">
                  <h4 className="font-semibold text-gray-900 mb-3">Histórico</h4>
                  {permuta.history && permuta.history.length > 0 ? (
                    <div className="space-y-2">
                      {permuta.history.map((entry) => (
                        <div key={entry.id} className="flex items-start gap-3 text-sm">
                          <Clock className="w-4 h-4 text-gray-400 mt-0.5" />
                          <div className="flex-1">
                            <p className="text-gray-900">
                              <span className="font-medium">{entry.actorName}</span> - {entry.action}
                            </p>
                            {entry.description && (
                              <p className="text-gray-600 text-xs mt-0.5">{entry.description}</p>
                            )}
                            <p className="text-gray-500 text-xs mt-0.5">
                              {new Date(entry.createdAt).toLocaleString('pt-BR')}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-gray-500">Nenhum histórico disponível</p>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Pagination */}
      {!isLoading && !error && totalPages > 1 && (
        <div className="flex justify-center items-center gap-2 pt-4">
          <button
            onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
            disabled={currentPage === 1}
            className="px-3 py-1 border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Anterior
          </button>
          <span className="text-sm text-gray-600">
            Página {currentPage} de {totalPages}
          </span>
          <button
            onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
            disabled={currentPage === totalPages}
            className="px-3 py-1 border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Próxima
          </button>
        </div>
      )}

      {/* Signature Flow Modal */}
      {signatureFlowPermuta && (
        <SignatureFlow
          permuta={signatureFlowPermuta}
          onComplete={() => {
            setSignatureFlowPermuta(null);
            fetchPermutas();
            if (onRefresh) onRefresh();
          }}
          onCancel={() => setSignatureFlowPermuta(null)}
        />
      )}
    </div>
  );
};
