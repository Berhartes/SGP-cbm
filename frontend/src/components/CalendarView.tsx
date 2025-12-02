/**
 * CalendarView Component
 * Displays monthly calendar with ala rotation, month status, and permuta management
 * Requirements: 10.1, 10.2, 15.3, 15.4, 16.1, 17.4, 19.2
 */

import React, { useState, useEffect, useMemo } from 'react';
import { 
  ChevronLeft, 
  ChevronRight, 
  Lock, 
  Unlock, 
  Grid3x3, 
  List,
  Filter,
  Calendar as CalendarIcon
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { calendarAPI } from '../services/api';
import type { MonthStatus } from '../types';

interface CalendarViewProps {
  onSelectDate?: (date: Date) => void;
  selectedDate?: Date | null;
}

interface CalendarDay {
  date: Date;
  ala: number;
  dayOfWeek: number;
  isCurrentMonth: boolean;
  isToday: boolean;
  isUserAla: boolean;
  isExpedienteWorkday?: boolean;
  isExpedienteService?: boolean;
}

type ViewMode = 'grid' | 'list';
type AlaFilter = '1' | '2' | '3' | '4' | 'expediente' | 'all';

export const CalendarView: React.FC<CalendarViewProps> = ({ 
  onSelectDate,
  selectedDate 
}) => {
  const { user } = useAuth();
  const [currentDate, setCurrentDate] = useState(new Date());
  const [monthStatus, setMonthStatus] = useState<MonthStatus | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [alaFilter, setAlaFilter] = useState<AlaFilter>('all');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  // Fetch month status and calendar data
  useEffect(() => {
    const fetchCalendarData = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const data = await calendarAPI.getCalendarMonth(year, month + 1);
        setMonthStatus(data.monthStatus);
      } catch (err) {
        console.error('Failed to fetch calendar data:', err);
        setError('Erro ao carregar calendário');
      } finally {
        setIsLoading(false);
      }
    };

    fetchCalendarData();
  }, [year, month]);

  // Calculate ala for a given date using the reference date algorithm
  // Reference: Nov 28, 2025 is Ala 4, with 4-day rotation
  const calculateAlaForDate = (date: Date): number => {
    const referenceDate = new Date(2025, 10, 28); // Nov 28, 2025
    const referenceAla = 4;
    
    const diffTime = date.getTime() - referenceDate.getTime();
    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
    
    // Calculate ala with 4-day cycle
    const alaOffset = diffDays % 4;
    let ala = referenceAla + alaOffset;
    
    // Normalize to 1-4 range
    while (ala > 4) ala -= 4;
    while (ala < 1) ala += 4;
    
    return ala;
  };

  // Check if date is an expediente workday (Mon-Fri by default)
  const isExpedienteWorkday = (date: Date): boolean => {
    const dayOfWeek = date.getDay();
    // 1-5 = Monday to Friday
    return dayOfWeek >= 1 && dayOfWeek <= 5;
  };

  // Generate calendar days for the current month
  const calendarDays = useMemo((): CalendarDay[] => {
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const startingDayOfWeek = firstDay.getDay();
    const daysInMonth = lastDay.getDate();
    
    const days: CalendarDay[] = [];
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Add days from previous month to fill the first week
    const prevMonthLastDay = new Date(year, month, 0).getDate();
    for (let i = startingDayOfWeek - 1; i >= 0; i--) {
      const date = new Date(year, month - 1, prevMonthLastDay - i);
      const ala = calculateAlaForDate(date);
      days.push({
        date,
        ala,
        dayOfWeek: date.getDay(),
        isCurrentMonth: false,
        isToday: false,
        isUserAla: user?.ala === String(ala) || user?.ala === 'expediente',
        isExpedienteWorkday: user?.ala === 'expediente' && isExpedienteWorkday(date),
      });
    }

    // Add days of current month
    for (let day = 1; day <= daysInMonth; day++) {
      const date = new Date(year, month, day);
      const ala = calculateAlaForDate(date);
      const isToday = date.getTime() === today.getTime();
      
      days.push({
        date,
        ala,
        dayOfWeek: date.getDay(),
        isCurrentMonth: true,
        isToday,
        isUserAla: user?.ala === String(ala) || user?.ala === 'expediente',
        isExpedienteWorkday: user?.ala === 'expediente' && isExpedienteWorkday(date),
      });
    }

    // Add days from next month to complete the grid
    const remainingDays = 42 - days.length; // 6 weeks * 7 days
    for (let day = 1; day <= remainingDays; day++) {
      const date = new Date(year, month + 1, day);
      const ala = calculateAlaForDate(date);
      days.push({
        date,
        ala,
        dayOfWeek: date.getDay(),
        isCurrentMonth: false,
        isToday: false,
        isUserAla: user?.ala === String(ala) || user?.ala === 'expediente',
        isExpedienteWorkday: user?.ala === 'expediente' && isExpedienteWorkday(date),
      });
    }

    return days;
  }, [year, month, user]);

  // Filter days based on ala filter and user role
  const filteredDays = useMemo(() => {
    if (!user) return calendarDays;

    // Escalantes see all alas (Requirements 15.4)
    const isEscalante = user.role === 'admin' || user.role === 'superadmin';
    
    if (isEscalante && alaFilter === 'all') {
      return calendarDays;
    }

    // Non-escalantes see only their ala (Requirements 15.3)
    if (!isEscalante) {
      return calendarDays.filter(day => {
        if (user.ala === 'expediente') {
          return day.isExpedienteWorkday || day.isExpedienteService;
        }
        return day.ala === parseInt(user.ala);
      });
    }

    // Apply ala filter for escalantes
    if (alaFilter === 'expediente') {
      return calendarDays.filter(day => day.isExpedienteWorkday || day.isExpedienteService);
    }
    
    if (alaFilter !== 'all') {
      return calendarDays.filter(day => day.ala === parseInt(alaFilter));
    }

    return calendarDays;
  }, [calendarDays, alaFilter, user]);

  // Navigate to previous month
  const goToPreviousMonth = () => {
    setCurrentDate(new Date(year, month - 1, 1));
  };

  // Navigate to next month
  const goToNextMonth = () => {
    setCurrentDate(new Date(year, month + 1, 1));
  };

  // Handle month lock/unlock (escalante only)
  const handleToggleMonthLock = async () => {
    if (!user || (user.role !== 'admin' && user.role !== 'superadmin')) {
      return;
    }

    try {
      const newStatus = monthStatus?.status === 'locked' ? 'open' : 'locked';
      const updated = await calendarAPI.updateMonthStatus(year, month + 1, newStatus);
      setMonthStatus(updated);
    } catch (err) {
      console.error('Failed to toggle month lock:', err);
      setError('Erro ao alterar status do mês');
    }
  };

  // Handle date selection
  const handleDateClick = (day: CalendarDay) => {
    if (!day.isCurrentMonth) return;
    if (onSelectDate) {
      onSelectDate(day.date);
    }
  };

  // Get ala color class
  const getAlaColorClass = (ala: number): string => {
    const colors = {
      1: 'bg-blue-100 text-blue-800 border-blue-300',
      2: 'bg-green-100 text-green-800 border-green-300',
      3: 'bg-yellow-100 text-yellow-800 border-yellow-300',
      4: 'bg-red-100 text-red-800 border-red-300',
    };
    return colors[ala as keyof typeof colors] || 'bg-gray-100 text-gray-800 border-gray-300';
  };

  // Get expediente color class
  const getExpedienteColorClass = (isService: boolean): string => {
    return isService 
      ? 'bg-purple-100 text-purple-800 border-purple-300' 
      : 'bg-indigo-100 text-indigo-800 border-indigo-300';
  };

  const monthNames = [
    'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
    'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
  ];

  const weekDays = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

  const isEscalante = user?.role === 'admin' || user?.role === 'superadmin';

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-gray-500">Carregando calendário...</div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg shadow-md p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-4">
          <button
            onClick={goToPreviousMonth}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
            aria-label="Mês anterior"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          
          <h2 className="text-2xl font-bold text-gray-900">
            {monthNames[month]} {year}
          </h2>
          
          <button
            onClick={goToNextMonth}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
            aria-label="Próximo mês"
          >
            <ChevronRight className="w-5 h-5" />
          </button>

          {/* Month Status Indicator */}
          {monthStatus && (
            <div className="flex items-center gap-2 ml-4">
              {monthStatus.status === 'locked' ? (
                <Lock className="w-5 h-5 text-red-500" />
              ) : (
                <Unlock className="w-5 h-5 text-green-500" />
              )}
              <span className="text-sm text-gray-600">
                {monthStatus.status === 'locked' ? 'Bloqueado' : 'Aberto'}
              </span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          {/* Ala Filter (escalante only) */}
          {isEscalante && (
            <div className="flex items-center gap-2">
              <Filter className="w-4 h-4 text-gray-500" />
              <select
                value={alaFilter}
                onChange={(e) => setAlaFilter(e.target.value as AlaFilter)}
                className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="all">Todas as Alas</option>
                <option value="1">Ala 1</option>
                <option value="2">Ala 2</option>
                <option value="3">Ala 3</option>
                <option value="4">Ala 4</option>
                <option value="expediente">Expediente</option>
              </select>
            </div>
          )}

          {/* View Mode Toggle */}
          <div className="flex items-center gap-1 bg-gray-100 rounded-lg p-1">
            <button
              onClick={() => setViewMode('grid')}
              className={`p-2 rounded transition-colors ${
                viewMode === 'grid' 
                  ? 'bg-white shadow-sm' 
                  : 'hover:bg-gray-200'
              }`}
              aria-label="Visualização em grade"
            >
              <Grid3x3 className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={`p-2 rounded transition-colors ${
                viewMode === 'list' 
                  ? 'bg-white shadow-sm' 
                  : 'hover:bg-gray-200'
              }`}
              aria-label="Visualização em lista"
            >
              <List className="w-4 h-4" />
            </button>
          </div>

          {/* Lock/Unlock Button (escalante only) */}
          {isEscalante && monthStatus && (
            <button
              onClick={handleToggleMonthLock}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors ${
                monthStatus.status === 'locked'
                  ? 'bg-green-500 hover:bg-green-600 text-white'
                  : 'bg-red-500 hover:bg-red-600 text-white'
              }`}
            >
              {monthStatus.status === 'locked' ? (
                <>
                  <Unlock className="w-4 h-4" />
                  Desbloquear
                </>
              ) : (
                <>
                  <Lock className="w-4 h-4" />
                  Bloquear
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
          {error}
        </div>
      )}

      {/* Grid View */}
      {viewMode === 'grid' && (
        <div className="grid grid-cols-7 gap-2">
          {/* Week day headers */}
          {weekDays.map((day) => (
            <div
              key={day}
              className="text-center font-semibold text-gray-700 py-2 text-sm"
            >
              {day}
            </div>
          ))}

          {/* Calendar days */}
          {filteredDays.map((day, index) => {
            const isSelected = selectedDate && 
              day.date.toDateString() === selectedDate.toDateString();
            
            return (
              <button
                key={index}
                onClick={() => handleDateClick(day)}
                disabled={!day.isCurrentMonth}
                className={`
                  relative min-h-[80px] p-2 rounded-lg border-2 transition-all
                  ${!day.isCurrentMonth ? 'opacity-30 cursor-not-allowed' : 'cursor-pointer'}
                  ${day.isToday ? 'ring-2 ring-blue-500' : ''}
                  ${isSelected ? 'ring-2 ring-purple-500' : ''}
                  ${day.isCurrentMonth ? 'hover:shadow-md' : ''}
                  ${
                    user?.ala === 'expediente'
                      ? getExpedienteColorClass(!!day.isExpedienteService)
                      : getAlaColorClass(day.ala)
                  }
                `}
              >
                <div className="text-sm font-semibold mb-1">
                  {day.date.getDate()}
                </div>
                
                {day.isCurrentMonth && (
                  <div className="text-xs">
                    {user?.ala === 'expediente' ? (
                      <div>
                        {day.isExpedienteService ? (
                          <span className="font-medium">24h</span>
                        ) : day.isExpedienteWorkday ? (
                          <span>Exp</span>
                        ) : null}
                      </div>
                    ) : (
                      <div>Ala {day.ala}</div>
                    )}
                  </div>
                )}

                {day.isToday && (
                  <div className="absolute top-1 right-1">
                    <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* List View */}
      {viewMode === 'list' && (
        <div className="space-y-2">
          {filteredDays
            .filter(day => day.isCurrentMonth)
            .map((day, index) => {
              const isSelected = selectedDate && 
                day.date.toDateString() === selectedDate.toDateString();
              
              return (
                <button
                  key={index}
                  onClick={() => handleDateClick(day)}
                  className={`
                    w-full flex items-center justify-between p-4 rounded-lg border-2 transition-all
                    ${isSelected ? 'ring-2 ring-purple-500' : ''}
                    hover:shadow-md
                    ${
                      user?.ala === 'expediente'
                        ? getExpedienteColorClass(!!day.isExpedienteService)
                        : getAlaColorClass(day.ala)
                    }
                  `}
                >
                  <div className="flex items-center gap-4">
                    <CalendarIcon className="w-5 h-5" />
                    <div className="text-left">
                      <div className="font-semibold">
                        {weekDays[day.dayOfWeek]}, {day.date.getDate()} de {monthNames[month]}
                      </div>
                      <div className="text-sm">
                        {user?.ala === 'expediente' ? (
                          day.isExpedienteService ? 'Serviço 24h' : 'Expediente'
                        ) : (
                          `Ala ${day.ala}`
                        )}
                      </div>
                    </div>
                  </div>
                  
                  {day.isToday && (
                    <span className="px-3 py-1 bg-blue-500 text-white text-xs font-medium rounded-full">
                      Hoje
                    </span>
                  )}
                </button>
              );
            })}
        </div>
      )}

      {/* Legend */}
      <div className="mt-6 pt-6 border-t border-gray-200">
        <h3 className="text-sm font-semibold text-gray-700 mb-3">Legenda:</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {user?.ala === 'expediente' ? (
            <>
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 rounded bg-indigo-100 border-2 border-indigo-300"></div>
                <span className="text-sm text-gray-600">Expediente</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 rounded bg-purple-100 border-2 border-purple-300"></div>
                <span className="text-sm text-gray-600">Serviço 24h</span>
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 rounded bg-blue-100 border-2 border-blue-300"></div>
                <span className="text-sm text-gray-600">Ala 1</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 rounded bg-green-100 border-2 border-green-300"></div>
                <span className="text-sm text-gray-600">Ala 2</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 rounded bg-yellow-100 border-2 border-yellow-300"></div>
                <span className="text-sm text-gray-600">Ala 3</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 rounded bg-red-100 border-2 border-red-300"></div>
                <span className="text-sm text-gray-600">Ala 4</span>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
