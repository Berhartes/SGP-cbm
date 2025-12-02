import prisma from '../lib/prisma';
import { Ala, MonthStatusEnum } from '@prisma/client';

// Reference date: November 28, 2025 (Ala 4)
const REFERENCE_DATE = new Date(2025, 10, 28); // Month is 0-indexed (10 = November)
const REFERENCE_ALA = 4;
const ALA_CYCLE_DAYS = 4;

export interface MonthStatusInfo {
  year: number;
  month: number;
  status: 'open' | 'locked';
  lockedBy?: number;
  lockedAt?: Date;
}

export interface ExpedienteConfigData {
  weekdaysPerWeek: 3 | 4;
  servicesPerMonth: 1 | 2;
  activeWeekdays: number[]; // 1=Monday, 2=Tuesday, ..., 5=Friday
}

export class CalendarService {
  /**
   * Calculate which ala is on duty for a given date
   * Implements Requirements 15.1, 15.2, 15.5
   * 
   * Uses reference date (Nov 28, 2025 = Ala 4) and 4-day cycle
   * Supports dates before and after reference date
   */
  calculateAlaForDate(date: Date): number {
    // Normalize dates to midnight UTC for consistent comparison
    const normalizedDate = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    const normalizedRef = new Date(Date.UTC(REFERENCE_DATE.getFullYear(), REFERENCE_DATE.getMonth(), REFERENCE_DATE.getDate()));
    
    // Calculate difference in days
    const diffTime = normalizedDate.getTime() - normalizedRef.getTime();
    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
    
    // Calculate ala using modulo arithmetic
    // For positive differences: (4 + (diffDays % 4)) % 4 gives offset from Ala 4
    // For negative differences: same formula works due to JavaScript's modulo behavior
    const offset = ((diffDays % ALA_CYCLE_DAYS) + ALA_CYCLE_DAYS) % ALA_CYCLE_DAYS;
    const ala = ((REFERENCE_ALA - 1 + offset) % ALA_CYCLE_DAYS) + 1;
    
    return ala;
  }

  /**
   * Get month status (open or locked)
   * Implements Requirements 10.1
   */
  async getMonthStatus(year: number, month: number): Promise<MonthStatusInfo> {
    const monthStatus = await prisma.monthStatus.findUnique({
      where: {
        year_month: {
          year,
          month,
        },
      },
    });

    if (!monthStatus) {
      // Default to open if not found
      return {
        year,
        month,
        status: 'open',
      };
    }

    return {
      year: monthStatus.year,
      month: monthStatus.month,
      status: monthStatus.status === MonthStatusEnum.OPEN ? 'open' : 'locked',
      lockedBy: monthStatus.lockedBy || undefined,
      lockedAt: monthStatus.lockedAt || undefined,
    };
  }

  /**
   * Set month status (lock or unlock)
   * Implements Requirements 10.2
   */
  async setMonthStatus(
    year: number,
    month: number,
    status: 'open' | 'locked',
    escalanteId: number
  ): Promise<MonthStatusInfo> {
    const statusEnum = status === 'open' ? MonthStatusEnum.OPEN : MonthStatusEnum.LOCKED;
    
    const monthStatus = await prisma.monthStatus.upsert({
      where: {
        year_month: {
          year,
          month,
        },
      },
      update: {
        status: statusEnum,
        lockedBy: status === 'locked' ? escalanteId : null,
        lockedAt: status === 'locked' ? new Date() : null,
      },
      create: {
        year,
        month,
        status: statusEnum,
        lockedBy: status === 'locked' ? escalanteId : null,
        lockedAt: status === 'locked' ? new Date() : null,
      },
    });

    // Log the action (Requirement 10.4)
    await prisma.auditLog.create({
      data: {
        userId: escalanteId,
        actionType: 'MONTH_STATUS_CHANGE',
        entityType: 'MONTH',
        entityId: year * 100 + month, // Unique identifier for year-month
        description: `Month ${month}/${year} ${status === 'locked' ? 'locked' : 'unlocked'}`,
        metadata: {
          year,
          month,
          status,
        },
      },
    });

    return {
      year: monthStatus.year,
      month: monthStatus.month,
      status: monthStatus.status === MonthStatusEnum.OPEN ? 'open' : 'locked',
      lockedBy: monthStatus.lockedBy || undefined,
      lockedAt: monthStatus.lockedAt || undefined,
    };
  }

  /**
   * Check if a date is available for a user to create a permuta
   * Validates ala ownership and month lock status
   * Implements Requirements 6.2, 10.2
   */
  async isDateAvailableForUser(
    date: Date,
    userId: number,
    userRole: string
  ): Promise<{ available: boolean; reason?: string }> {
    // Get user
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { ala: true },
    });

    if (!user) {
      return { available: false, reason: 'Usuário não encontrado' };
    }

    // Expediente users have different rules
    if (user.ala === Ala.EXPEDIENTE) {
      // For Expediente, we don't check ala rotation
      // Just check month status
      const monthStatus = await this.getMonthStatus(date.getFullYear(), date.getMonth() + 1);
      
      if (monthStatus.status === 'locked' && userRole !== 'ADMIN' && userRole !== 'SUPERADMIN') {
        return { available: false, reason: 'Mês bloqueado pelo escalante' };
      }
      
      return { available: true };
    }

    // For regular alas (1-4), check if date belongs to user's ala
    const dateAla = this.calculateAlaForDate(date);
    const userAlaNumber = parseInt(user.ala.replace('ALA_', ''));

    if (dateAla !== userAlaNumber) {
      return { available: false, reason: 'A data selecionada não pertence à sua ala' };
    }

    // Check month lock status
    const monthStatus = await this.getMonthStatus(date.getFullYear(), date.getMonth() + 1);
    
    if (monthStatus.status === 'locked' && userRole !== 'ADMIN' && userRole !== 'SUPERADMIN') {
      return { available: false, reason: 'Mês bloqueado pelo escalante' };
    }

    return { available: true };
  }

  /**
   * Get all service dates for a user within a date range
   * Implements Requirements 15.3, 15.4
   */
  async getServiceDatesForUser(
    userId: number,
    startDate: Date,
    endDate: Date
  ): Promise<Date[]> {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { ala: true, role: true },
    });

    if (!user) {
      return [];
    }

    const serviceDates: Date[] = [];
    const currentDate = new Date(startDate);

    // For Expediente users, include both weekdays and scheduled 24h services
    if (user.ala === Ala.EXPEDIENTE) {
      while (currentDate <= endDate) {
        // Check if it's a configured weekday
        if (await this.isExpedienteWorkday(currentDate)) {
          serviceDates.push(new Date(currentDate));
        }
        
        currentDate.setDate(currentDate.getDate() + 1);
      }
      
      // Add scheduled 24h services
      const services = await prisma.expedienteService.findMany({
        where: {
          userId,
          serviceDate: {
            gte: startDate,
            lte: endDate,
          },
        },
      });
      
      services.forEach(service => {
        serviceDates.push(new Date(service.serviceDate));
      });
      
      return serviceDates;
    }

    // For regular alas, return dates where their ala is on duty
    const userAlaNumber = parseInt(user.ala.replace('ALA_', ''));

    while (currentDate <= endDate) {
      const dateAla = this.calculateAlaForDate(currentDate);
      
      if (dateAla === userAlaNumber) {
        serviceDates.push(new Date(currentDate));
      }
      
      currentDate.setDate(currentDate.getDate() + 1);
    }

    return serviceDates;
  }

  /**
   * Get Expediente configuration
   * Implements Requirements 19.4, 19.5
   */
  async getExpedienteConfig(): Promise<ExpedienteConfigData> {
    const config = await prisma.expedienteConfig.findFirst({
      orderBy: { createdAt: 'desc' },
    });

    if (!config) {
      // Return default configuration
      return {
        weekdaysPerWeek: 4,
        servicesPerMonth: 1,
        activeWeekdays: [1, 2, 3, 4], // Monday to Thursday
      };
    }

    return {
      weekdaysPerWeek: config.weekdaysPerWeek as 3 | 4,
      servicesPerMonth: config.servicesPerMonth as 1 | 2,
      activeWeekdays: config.activeWeekdays,
    };
  }

  /**
   * Update Expediente configuration
   * Implements Requirements 19.4, 19.5
   */
  async updateExpedienteConfig(
    config: ExpedienteConfigData,
    updatedBy: number
  ): Promise<ExpedienteConfigData> {
    // Validate configuration
    if (config.weekdaysPerWeek !== 3 && config.weekdaysPerWeek !== 4) {
      throw new Error('Dias úteis por semana deve ser 3 ou 4');
    }

    if (config.servicesPerMonth !== 1 && config.servicesPerMonth !== 2) {
      throw new Error('Serviços por mês deve ser 1 ou 2');
    }

    // Validate active weekdays
    if (config.activeWeekdays.length !== config.weekdaysPerWeek) {
      throw new Error(`Deve haver exatamente ${config.weekdaysPerWeek} dias úteis configurados`);
    }

    // Validate weekday numbers (1-5 for Monday-Friday)
    for (const day of config.activeWeekdays) {
      if (day < 1 || day > 5) {
        throw new Error('Dias úteis devem estar entre 1 (Segunda) e 5 (Sexta)');
      }
    }

    const newConfig = await prisma.expedienteConfig.create({
      data: {
        weekdaysPerWeek: config.weekdaysPerWeek,
        servicesPerMonth: config.servicesPerMonth,
        activeWeekdays: config.activeWeekdays,
      },
    });

    // Log the configuration change
    await prisma.auditLog.create({
      data: {
        userId: updatedBy,
        actionType: 'EXPEDIENTE_CONFIG_CHANGE',
        entityType: 'CONFIG',
        entityId: newConfig.id,
        description: `Expediente configuration updated: ${config.weekdaysPerWeek} days/week, ${config.servicesPerMonth} services/month`,
        metadata: config,
      },
    });

    return {
      weekdaysPerWeek: newConfig.weekdaysPerWeek as 3 | 4,
      servicesPerMonth: newConfig.servicesPerMonth as 1 | 2,
      activeWeekdays: newConfig.activeWeekdays,
    };
  }

  /**
   * Check if a date is an Expediente workday
   * Implements Requirements 19.2
   */
  async isExpedienteWorkday(date: Date): Promise<boolean> {
    const config = await this.getExpedienteConfig();
    
    // Get day of week (0 = Sunday, 1 = Monday, ..., 6 = Saturday)
    const dayOfWeek = date.getDay();
    
    // Convert to our format (1 = Monday, ..., 5 = Friday)
    // Sunday (0) and Saturday (6) are never workdays
    if (dayOfWeek === 0 || dayOfWeek === 6) {
      return false;
    }
    
    const dayNumber = dayOfWeek; // 1-5 for Monday-Friday
    
    return config.activeWeekdays.includes(dayNumber);
  }

  /**
   * Get scheduled 24h services for an Expediente user in a given month
   * Implements Requirements 19.1, 19.2
   */
  async getExpedienteServicesForUser(
    userId: number,
    year: number,
    month: number
  ): Promise<Date[]> {
    const services = await prisma.expedienteService.findMany({
      where: {
        userId,
        year,
        month,
      },
      orderBy: {
        serviceDate: 'asc',
      },
    });

    return services.map(s => new Date(s.serviceDate));
  }

  /**
   * Schedule a 24h service for an Expediente user
   * Implements Requirements 19.1, 19.2
   */
  async scheduleExpedienteService(
    userId: number,
    date: Date
  ): Promise<void> {
    const year = date.getFullYear();
    const month = date.getMonth() + 1;

    // Check if user is Expediente
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { ala: true },
    });

    if (!user || user.ala !== Ala.EXPEDIENTE) {
      throw new Error('Usuário não pertence à Ala Expediente');
    }

    // Check if user already has maximum services for this month
    const config = await this.getExpedienteConfig();
    const existingServices = await prisma.expedienteService.count({
      where: {
        userId,
        year,
        month,
      },
    });

    if (existingServices >= config.servicesPerMonth) {
      throw new Error(`Usuário já possui ${config.servicesPerMonth} serviço(s) agendado(s) para este mês`);
    }

    // Create the service
    await prisma.expedienteService.create({
      data: {
        userId,
        serviceDate: date,
        year,
        month,
      },
    });
  }

  /**
   * Get available dates for scheduling 24h services in a month
   * Implements Requirements 19.2
   */
  async getAvailableExpedienteServiceDates(
    year: number,
    month: number
  ): Promise<Date[]> {
    const availableDates: Date[] = [];
    
    // Get all dates in the month
    const firstDay = new Date(year, month - 1, 1);
    const lastDay = new Date(year, month, 0);
    
    const currentDate = new Date(firstDay);
    
    while (currentDate <= lastDay) {
      // 24h services can be on any day of the month
      // (not restricted to weekdays like regular expediente work)
      availableDates.push(new Date(currentDate));
      currentDate.setDate(currentDate.getDate() + 1);
    }
    
    return availableDates;
  }
}

export const calendarService = new CalendarService();
