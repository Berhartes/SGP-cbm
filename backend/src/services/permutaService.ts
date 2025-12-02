import prisma from '../lib/prisma';
import { PermutaStatus, PermutaType, UserRole } from '@prisma/client';
import { calendarService } from './calendarService';
import { PermutaRepository, CreatePermutaData, PermutaFilters, PermutaWithRelations } from '../repositories/PermutaRepository';

export interface CreatePermutaDTO {
  requesterId: number;
  substituteId?: number;
  dateOut: Date;
  dateIn: Date;
  permutaType?: PermutaType;
}

export interface VolunteerDTO {
  permutaId: number;
  userId: number;
}

export interface HomologateDTO {
  permutaId: number;
  escalanteId: number;
}

export class PermutaService {
  private permutaRepository: PermutaRepository;

  constructor() {
    this.permutaRepository = new PermutaRepository(prisma);
  }

  /**
   * Create a new permuta with validation
   * Implements Requirements 6.1, 6.2, 6.3, 6.4, 6.5
   */
  async createPermuta(data: CreatePermutaDTO): Promise<PermutaWithRelations> {
    // Get requester user
    const requester = await prisma.user.findUnique({
      where: { id: data.requesterId },
      select: { id: true, ala: true, role: true },
    });

    if (!requester) {
      throw new Error('Solicitante não encontrado');
    }

    // Validate that dateOut belongs to requester's ala (Requirement 6.2)
    const dateAvailability = await calendarService.isDateAvailableForUser(
      data.dateOut,
      data.requesterId,
      requester.role
    );

    if (!dateAvailability.available) {
      throw new Error(dateAvailability.reason || 'Data não disponível');
    }

    // If substitute is provided, validate they exist and are from same ala
    if (data.substituteId) {
      const substitute = await prisma.user.findUnique({
        where: { id: data.substituteId },
        select: { id: true, ala: true },
      });

      if (!substitute) {
        throw new Error('Substituto não encontrado');
      }

      // Validate substitute is from same ala
      if (substitute.ala !== requester.ala) {
        throw new Error('Substituto deve ser da mesma ala');
      }
    }

    // Create permuta with automatic status determination (Requirements 6.3, 6.4)
    const createData: CreatePermutaData = {
      requesterId: data.requesterId,
      substituteId: data.substituteId,
      dateOut: data.dateOut,
      dateIn: data.dateIn,
      permutaType: data.permutaType || PermutaType.SERVICO_24H,
    };

    const permuta = await this.permutaRepository.create(createData);

    // Create initial history entry
    await prisma.permutaHistory.create({
      data: {
        permutaId: permuta.id,
        actorId: data.requesterId,
        action: 'Permuta criada',
        description: data.substituteId
          ? 'Permuta criada com substituto definido'
          : 'Permuta criada sem substituto (pendente)',
      },
    });

    // Log audit (Requirement 12.2)
    await prisma.auditLog.create({
      data: {
        userId: data.requesterId,
        actionType: 'PERMUTA_CREATED',
        entityType: 'PERMUTA',
        entityId: permuta.id,
        description: `Permuta ${permuta.id} criada para ${data.dateOut.toISOString().split('T')[0]}`,
        metadata: {
          permutaId: permuta.id,
          dateOut: data.dateOut,
          dateIn: data.dateIn,
          hasSubstitute: !!data.substituteId,
        },
      },
    });

    // If substitute is defined, notify them (Requirement 16.2)
    if (data.substituteId) {
      await prisma.notification.create({
        data: {
          userId: data.substituteId,
          message: 'Você foi designado como substituto em uma permuta',
          type: 'SUBSTITUTE_ASSIGNED',
          relatedPermutaId: permuta.id,
        },
      });
    }

    // Return permuta with relations
    const permutaWithRelations = await this.permutaRepository.findByIdWithRelations(permuta.id);
    if (!permutaWithRelations) {
      throw new Error('Erro ao buscar permuta criada');
    }

    return permutaWithRelations;
  }

  /**
   * Get permuta by ID
   */
  async getPermutaById(id: number): Promise<PermutaWithRelations | null> {
    return await this.permutaRepository.findByIdWithRelations(id);
  }

  /**
   * Get permutas by user (either requester or substitute)
   */
  async getPermutasByUser(userId: number): Promise<PermutaWithRelations[]> {
    const filters: PermutaFilters = {};
    const permutas = await this.permutaRepository.findWithFilters(filters);
    
    // Filter to only include permutas where user is involved
    return permutas.filter(
      p => p.requesterId === userId || p.substituteId === userId
    );
  }

  /**
   * Get pending permutas (without substitute)
   * Implements Requirement 7.1
   */
  async getPendingSubstitutes(): Promise<PermutaWithRelations[]> {
    return await this.permutaRepository.findPending();
  }

  /**
   * Volunteer as substitute for a pending permuta
   * Implements Requirements 7.2, 7.3
   */
  async volunteerAsSubstitute(permutaId: number, userId: number): Promise<PermutaWithRelations> {
    // Get permuta
    const permuta = await this.permutaRepository.findById(permutaId);
    
    if (!permuta) {
      throw new Error('Permuta não encontrada');
    }

    // Validate permuta is pending substitute (Requirement 7.4)
    if (permuta.status !== PermutaStatus.PENDENTE_SUBSTITUTO) {
      throw new Error('Permuta não está pendente de substituto');
    }

    // Validate permuta doesn't already have a substitute
    if (permuta.substituteId) {
      throw new Error('Permuta já possui um substituto');
    }

    // Get volunteer user
    const volunteer = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, ala: true, name: true },
    });

    if (!volunteer) {
      throw new Error('Usuário não encontrado');
    }

    // Get requester to validate ala
    const requester = await prisma.user.findUnique({
      where: { id: permuta.requesterId },
      select: { ala: true },
    });

    if (!requester) {
      throw new Error('Solicitante não encontrado');
    }

    // Validate volunteer is from same ala
    if (volunteer.ala !== requester.ala) {
      throw new Error('Substituto deve ser da mesma ala do solicitante');
    }

    // Update permuta with substitute and change status (Requirement 7.3)
    const updatedPermuta = await this.permutaRepository.update(permutaId, {
      substituteId: userId,
      status: PermutaStatus.AGUARDANDO_ASSINATURA_SUBSTITUTO,
    });

    // Create history entry (Requirement 7.5)
    await prisma.permutaHistory.create({
      data: {
        permutaId,
        actorId: userId,
        action: 'Voluntariou-se como substituto',
        description: `${volunteer.name} se voluntariou como substituto`,
      },
    });

    // Log audit
    await prisma.auditLog.create({
      data: {
        userId,
        actionType: 'PERMUTA_VOLUNTEER',
        entityType: 'PERMUTA',
        entityId: permutaId,
        description: `Usuário ${volunteer.name} se voluntariou como substituto na permuta ${permutaId}`,
        metadata: {
          permutaId,
          substituteId: userId,
        },
      },
    });

    // Notify the substitute
    await prisma.notification.create({
      data: {
        userId,
        message: 'Você se voluntariou como substituto em uma permuta',
        type: 'SUBSTITUTE_ASSIGNED',
        relatedPermutaId: permutaId,
      },
    });

    // Notify the requester
    await prisma.notification.create({
      data: {
        userId: permuta.requesterId,
        message: `${volunteer.name} se voluntariou como substituto na sua permuta`,
        type: 'SUBSTITUTE_ASSIGNED',
        relatedPermutaId: permutaId,
      },
    });

    // Return updated permuta with relations
    const permutaWithRelations = await this.permutaRepository.findByIdWithRelations(permutaId);
    if (!permutaWithRelations) {
      throw new Error('Erro ao buscar permuta atualizada');
    }

    return permutaWithRelations;
  }

  /**
   * Update permuta status with validation
   * Implements valid status transitions
   */
  async updateStatus(permutaId: number, newStatus: PermutaStatus, userId: number): Promise<PermutaWithRelations> {
    const permuta = await this.permutaRepository.findById(permutaId);
    
    if (!permuta) {
      throw new Error('Permuta não encontrada');
    }

    // Validate status transition
    const validTransitions: Record<PermutaStatus, PermutaStatus[]> = {
      [PermutaStatus.PENDENTE_SUBSTITUTO]: [
        PermutaStatus.AGUARDANDO_ASSINATURA_SUBSTITUTO,
        PermutaStatus.CANCELADO,
      ],
      [PermutaStatus.AGUARDANDO_ASSINATURA_SOLICITANTE]: [
        PermutaStatus.AGUARDANDO_ASSINATURA_SUBSTITUTO,
        PermutaStatus.CANCELADO,
      ],
      [PermutaStatus.AGUARDANDO_ASSINATURA_SUBSTITUTO]: [
        PermutaStatus.AGUARDANDO_HOMOLOGACAO,
        PermutaStatus.CANCELADO,
      ],
      [PermutaStatus.AGUARDANDO_HOMOLOGACAO]: [
        PermutaStatus.HOMOLOGADO,
        PermutaStatus.CANCELADO,
      ],
      [PermutaStatus.HOMOLOGADO]: [],
      [PermutaStatus.CANCELADO]: [],
    };

    const allowedTransitions = validTransitions[permuta.status];
    if (!allowedTransitions.includes(newStatus)) {
      throw new Error(`Transição de status inválida: ${permuta.status} -> ${newStatus}`);
    }

    // Update status
    const updatedPermuta = await this.permutaRepository.update(permutaId, {
      status: newStatus,
    });

    // Create history entry (Requirement 13.3)
    await prisma.permutaHistory.create({
      data: {
        permutaId,
        actorId: userId,
        action: `Status alterado para ${newStatus}`,
        description: `Status da permuta alterado de ${permuta.status} para ${newStatus}`,
      },
    });

    // Log audit
    await prisma.auditLog.create({
      data: {
        userId,
        actionType: 'PERMUTA_STATUS_CHANGE',
        entityType: 'PERMUTA',
        entityId: permutaId,
        description: `Status da permuta ${permutaId} alterado para ${newStatus}`,
        metadata: {
          permutaId,
          oldStatus: permuta.status,
          newStatus,
        },
      },
    });

    // Return updated permuta with relations
    const permutaWithRelations = await this.permutaRepository.findByIdWithRelations(permutaId);
    if (!permutaWithRelations) {
      throw new Error('Erro ao buscar permuta atualizada');
    }

    return permutaWithRelations;
  }

  /**
   * Homologate a permuta (escalante only)
   * Implements Requirement 9.2
   */
  async homologate(permutaId: number, escalanteId: number): Promise<PermutaWithRelations> {
    // Validate escalante has admin role
    const escalante = await prisma.user.findUnique({
      where: { id: escalanteId },
      select: { id: true, role: true, name: true },
    });

    if (!escalante) {
      throw new Error('Escalante não encontrado');
    }

    if (escalante.role !== UserRole.ADMIN && escalante.role !== UserRole.SUPERADMIN) {
      throw new Error('Apenas escalantes podem homologar permutas');
    }

    // Get permuta
    const permuta = await this.permutaRepository.findById(permutaId);
    
    if (!permuta) {
      throw new Error('Permuta não encontrada');
    }

    // Validate permuta is awaiting homologation
    if (permuta.status !== PermutaStatus.AGUARDANDO_HOMOLOGACAO) {
      throw new Error('Permuta não está aguardando homologação');
    }

    // Update permuta to homologated status (Requirement 9.2)
    const updatedPermuta = await this.permutaRepository.update(permutaId, {
      status: PermutaStatus.HOMOLOGADO,
      homologatedBy: escalanteId,
      homologatedAt: new Date(),
    });

    // Create history entry
    await prisma.permutaHistory.create({
      data: {
        permutaId,
        actorId: escalanteId,
        action: 'Permuta homologada',
        description: `Permuta homologada por ${escalante.name}`,
      },
    });

    // Log audit (Requirement 12.2)
    await prisma.auditLog.create({
      data: {
        userId: escalanteId,
        actionType: 'PERMUTA_HOMOLOGATED',
        entityType: 'PERMUTA',
        entityId: permutaId,
        description: `Permuta ${permutaId} homologada por ${escalante.name}`,
        metadata: {
          permutaId,
          escalanteId,
        },
      },
    });

    // Notify both parties (Requirement 9.5)
    await prisma.notification.create({
      data: {
        userId: permuta.requesterId,
        message: 'Sua permuta foi homologada',
        type: 'HOMOLOGATED',
        relatedPermutaId: permutaId,
      },
    });

    if (permuta.substituteId) {
      await prisma.notification.create({
        data: {
          userId: permuta.substituteId,
          message: 'A permuta em que você é substituto foi homologada',
          type: 'HOMOLOGATED',
          relatedPermutaId: permutaId,
        },
      });
    }

    // Return updated permuta with relations
    const permutaWithRelations = await this.permutaRepository.findByIdWithRelations(permutaId);
    if (!permutaWithRelations) {
      throw new Error('Erro ao buscar permuta atualizada');
    }

    return permutaWithRelations;
  }

  /**
   * Filter permutas with multiple criteria
   * Implements Requirement 11.1, 11.2, 11.3, 11.4
   */
  async filterPermutas(filters: PermutaFilters): Promise<PermutaWithRelations[]> {
    return await this.permutaRepository.findWithFilters(filters);
  }

  /**
   * Get permuta history
   * Implements Requirements 13.1, 13.2, 13.5
   */
  async getHistory(permutaId: number) {
    const history = await prisma.permutaHistory.findMany({
      where: { permutaId },
      include: {
        actor: {
          select: {
            id: true,
            name: true,
            rg: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' }, // Reverse chronological order (Requirement 13.5)
    });

    return history.map(entry => ({
      id: entry.id,
      permutaId: entry.permutaId,
      actorId: entry.actorId,
      actorName: entry.actor.name,
      action: entry.action,
      description: entry.description,
      createdAt: entry.createdAt,
    }));
  }
}

export const permutaService = new PermutaService();
