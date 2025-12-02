import { PrismaClient, Permuta, PermutaStatus, PermutaType, Prisma } from '@prisma/client';
import { NotFoundError, DatabaseError } from './errors';

export interface CreatePermutaData {
  requesterId: number;
  substituteId?: number;
  dateOut: Date;
  dateIn: Date;
  permutaType?: PermutaType;
  status?: PermutaStatus;
}

export interface UpdatePermutaData {
  substituteId?: number;
  status?: PermutaStatus;
  documentUrl?: string;
  homologatedBy?: number;
  homologatedAt?: Date;
}

export interface PermutaFilters {
  requesterId?: number;
  substituteId?: number;
  status?: PermutaStatus;
  permutaType?: PermutaType;
  dateOut?: Date;
  dateIn?: Date;
  dateRange?: {
    start: Date;
    end: Date;
  };
  year?: number;
  month?: number;
}

export interface PermutaWithRelations extends Permuta {
  requester: {
    id: number;
    name: string;
    rg: string;
    ala: string;
  };
  substitute?: {
    id: number;
    name: string;
    rg: string;
    ala: string;
  } | null;
  homologator?: {
    id: number;
    name: string;
    rg: string;
  } | null;
}

export class PermutaRepository {
  constructor(private prisma: PrismaClient) {}

  /**
   * Create a new permuta
   */
  async create(data: CreatePermutaData): Promise<Permuta> {
    try {
      // Determine initial status based on whether substitute is provided
      const status = data.status || (
        data.substituteId
          ? PermutaStatus.AGUARDANDO_ASSINATURA_SOLICITANTE
          : PermutaStatus.PENDENTE_SUBSTITUTO
      );

      return await this.prisma.permuta.create({
        data: {
          requesterId: data.requesterId,
          substituteId: data.substituteId,
          dateOut: data.dateOut,
          dateIn: data.dateIn,
          permutaType: data.permutaType || PermutaType.SERVICO_24H,
          status,
        },
      });
    } catch (error) {
      throw new DatabaseError('Failed to create permuta', error);
    }
  }

  /**
   * Find permuta by ID
   */
  async findById(id: number): Promise<Permuta | null> {
    try {
      return await this.prisma.permuta.findUnique({
        where: { id },
      });
    } catch (error) {
      throw new DatabaseError('Failed to find permuta by ID', error);
    }
  }

  /**
   * Find permuta by ID with relations
   */
  async findByIdWithRelations(id: number): Promise<PermutaWithRelations | null> {
    try {
      return await this.prisma.permuta.findUnique({
        where: { id },
        include: {
          requester: {
            select: {
              id: true,
              name: true,
              rg: true,
              ala: true,
            },
          },
          substitute: {
            select: {
              id: true,
              name: true,
              rg: true,
              ala: true,
            },
          },
          homologator: {
            select: {
              id: true,
              name: true,
              rg: true,
            },
          },
        },
      }) as PermutaWithRelations | null;
    } catch (error) {
      throw new DatabaseError('Failed to find permuta with relations', error);
    }
  }

  /**
   * Find permutas by requester
   */
  async findByRequester(requesterId: number): Promise<Permuta[]> {
    try {
      return await this.prisma.permuta.findMany({
        where: { requesterId },
        orderBy: { createdAt: 'desc' },
      });
    } catch (error) {
      throw new DatabaseError('Failed to find permutas by requester', error);
    }
  }

  /**
   * Find permutas by substitute
   */
  async findBySubstitute(substituteId: number): Promise<Permuta[]> {
    try {
      return await this.prisma.permuta.findMany({
        where: { substituteId },
        orderBy: { createdAt: 'desc' },
      });
    } catch (error) {
      throw new DatabaseError('Failed to find permutas by substitute', error);
    }
  }

  /**
   * Find permutas by user (either requester or substitute)
   */
  async findByUser(userId: number): Promise<Permuta[]> {
    try {
      return await this.prisma.permuta.findMany({
        where: {
          OR: [
            { requesterId: userId },
            { substituteId: userId },
          ],
        },
        orderBy: { createdAt: 'desc' },
      });
    } catch (error) {
      throw new DatabaseError('Failed to find permutas by user', error);
    }
  }

  /**
   * Find permutas by status
   */
  async findByStatus(status: PermutaStatus): Promise<Permuta[]> {
    try {
      return await this.prisma.permuta.findMany({
        where: { status },
        orderBy: { createdAt: 'desc' },
      });
    } catch (error) {
      throw new DatabaseError('Failed to find permutas by status', error);
    }
  }

  /**
   * Find pending permutas (without substitute)
   */
  async findPending(): Promise<PermutaWithRelations[]> {
    try {
      return await this.prisma.permuta.findMany({
        where: {
          status: PermutaStatus.PENDENTE_SUBSTITUTO,
        },
        include: {
          requester: {
            select: {
              id: true,
              name: true,
              rg: true,
              ala: true,
            },
          },
          substitute: {
            select: {
              id: true,
              name: true,
              rg: true,
              ala: true,
            },
          },
          homologator: {
            select: {
              id: true,
              name: true,
              rg: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      }) as PermutaWithRelations[];
    } catch (error) {
      throw new DatabaseError('Failed to find pending permutas', error);
    }
  }

  /**
   * Find permutas with complex filters
   */
  async findWithFilters(filters: PermutaFilters): Promise<PermutaWithRelations[]> {
    try {
      const where: Prisma.PermutaWhereInput = {};

      if (filters.requesterId) {
        where.requesterId = filters.requesterId;
      }

      if (filters.substituteId) {
        where.substituteId = filters.substituteId;
      }

      if (filters.status) {
        where.status = filters.status;
      }

      if (filters.permutaType) {
        where.permutaType = filters.permutaType;
      }

      if (filters.dateOut) {
        where.dateOut = filters.dateOut;
      }

      if (filters.dateIn) {
        where.dateIn = filters.dateIn;
      }

      if (filters.dateRange) {
        where.OR = [
          {
            dateOut: {
              gte: filters.dateRange.start,
              lte: filters.dateRange.end,
            },
          },
          {
            dateIn: {
              gte: filters.dateRange.start,
              lte: filters.dateRange.end,
            },
          },
        ];
      }

      if (filters.year && filters.month) {
        const startDate = new Date(filters.year, filters.month - 1, 1);
        const endDate = new Date(filters.year, filters.month, 0);
        where.OR = [
          {
            dateOut: {
              gte: startDate,
              lte: endDate,
            },
          },
          {
            dateIn: {
              gte: startDate,
              lte: endDate,
            },
          },
        ];
      }

      return await this.prisma.permuta.findMany({
        where,
        include: {
          requester: {
            select: {
              id: true,
              name: true,
              rg: true,
              ala: true,
            },
          },
          substitute: {
            select: {
              id: true,
              name: true,
              rg: true,
              ala: true,
            },
          },
          homologator: {
            select: {
              id: true,
              name: true,
              rg: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      }) as PermutaWithRelations[];
    } catch (error) {
      throw new DatabaseError('Failed to find permutas with filters', error);
    }
  }

  /**
   * Update permuta
   */
  async update(id: number, data: UpdatePermutaData): Promise<Permuta> {
    try {
      return await this.prisma.permuta.update({
        where: { id },
        data,
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2025') {
          throw new NotFoundError('Permuta', id);
        }
      }
      throw new DatabaseError('Failed to update permuta', error);
    }
  }

  /**
   * Delete permuta
   */
  async delete(id: number): Promise<void> {
    try {
      await this.prisma.permuta.delete({
        where: { id },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2025') {
          throw new NotFoundError('Permuta', id);
        }
      }
      throw new DatabaseError('Failed to delete permuta', error);
    }
  }

  /**
   * Count permutas by status
   */
  async countByStatus(status: PermutaStatus): Promise<number> {
    try {
      return await this.prisma.permuta.count({
        where: { status },
      });
    } catch (error) {
      throw new DatabaseError('Failed to count permutas by status', error);
    }
  }

  /**
   * Get all permutas
   */
  async findAll(): Promise<PermutaWithRelations[]> {
    try {
      return await this.prisma.permuta.findMany({
        include: {
          requester: {
            select: {
              id: true,
              name: true,
              rg: true,
              ala: true,
            },
          },
          substitute: {
            select: {
              id: true,
              name: true,
              rg: true,
              ala: true,
            },
          },
          homologator: {
            select: {
              id: true,
              name: true,
              rg: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      }) as PermutaWithRelations[];
    } catch (error) {
      throw new DatabaseError('Failed to find all permutas', error);
    }
  }
}
