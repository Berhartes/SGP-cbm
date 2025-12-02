/**
 * Calendar Screen
 * Main screen for viewing and managing the service calendar
 * Requirements: 10.1, 15.3, 15.4
 */

import React, { useState } from 'react';
import { CalendarView, PermutaForm } from '../components';
import { useAuth } from '../contexts/AuthContext';

export const CalendarScreen: React.FC = () => {
  const { user } = useAuth();
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [showPermutaForm, setShowPermutaForm] = useState(false);

  const handleDateSelect = (date: Date) => {
    setSelectedDate(date);
  };

  const handleCreatePermuta = () => {
    if (selectedDate) {
      setShowPermutaForm(true);
    }
  };

  const handleCloseForm = () => {
    setShowPermutaForm(false);
  };

  const handleFormSuccess = () => {
    // Refresh calendar or show success message
    setSelectedDate(null);
    setShowPermutaForm(false);
  };

  if (!user) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-gray-500">Carregando...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-7xl mx-auto">
        <div className="mb-6">
          <h1 className="text-3xl font-bold text-gray-900">Escala de Serviço</h1>
          <p className="text-gray-600 mt-2">
            {user.role === 'admin' || user.role === 'superadmin'
              ? 'Visualize e gerencie a escala de todas as alas'
              : `Visualize sua escala - Ala ${user.ala === 'expediente' ? 'Expediente' : user.ala}`}
          </p>
        </div>

        <CalendarView 
          onSelectDate={handleDateSelect}
          selectedDate={selectedDate}
        />

        {selectedDate && !showPermutaForm && (
          <div className="mt-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
            <h3 className="font-semibold text-blue-900 mb-2">Data Selecionada</h3>
            <p className="text-blue-700">
              {selectedDate.toLocaleDateString('pt-BR', {
                weekday: 'long',
                year: 'numeric',
                month: 'long',
                day: 'numeric',
              })}
            </p>
            <div className="flex gap-3 mt-3">
              <button
                onClick={handleCreatePermuta}
                className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors"
              >
                Criar Permuta
              </button>
              <button
                onClick={() => setSelectedDate(null)}
                className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
              >
                Cancelar
              </button>
            </div>
          </div>
        )}

        {/* Permuta Form Modal */}
        {showPermutaForm && selectedDate && (
          <PermutaForm
            selectedDate={selectedDate}
            onClose={handleCloseForm}
            onSuccess={handleFormSuccess}
          />
        )}
      </div>
    </div>
  );
};
