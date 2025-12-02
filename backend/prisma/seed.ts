import { PrismaClient, UserRole, Ala, PermutaStatus, PermutaType } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting database seeding...');

  // Clear existing data (in reverse order of dependencies)
  console.log('🧹 Cleaning existing data...');
  await prisma.notification.deleteMany();
  await prisma.permutaHistory.deleteMany();
  await prisma.permuta.deleteMany();
  await prisma.expedienteService.deleteMany();
  await prisma.session.deleteMany();
  await prisma.auditLog.deleteMany();
  await prisma.monthStatus.deleteMany();
  await prisma.user.deleteMany();
  await prisma.expedienteConfig.deleteMany();

  // Create Expediente configuration
  console.log('⚙️  Creating Expediente configuration...');
  await prisma.expedienteConfig.create({
    data: {
      weekdaysPerWeek: 4,
      servicesPerMonth: 1,
      activeWeekdays: [1, 2, 3, 4], // Monday to Thursday
    },
  });

  // Hash passwords
  const defaultPasswordHash = await bcrypt.hash('0000', 12);
  const testPasswordHash = await bcrypt.hash('senha123', 12);

  // Create Super Admin (RG 54444, senha 0000)
  console.log('👑 Creating Super Admin...');
  const superAdmin = await prisma.user.create({
    data: {
      rg: '54444',
      cpfEncrypted: await encryptCPF('12345678901'),
      passwordHash: defaultPasswordHash,
      name: 'Super Administrador',
      matricula: '000001',
      role: UserRole.SUPERADMIN,
      ala: Ala.ALA_1,
      isFirstLogin: false,
    },
  });

  // Create Escalantes (Admins)
  console.log('👮 Creating Escalantes...');
  const escalante1 = await prisma.user.create({
    data: {
      rg: '11111',
      cpfEncrypted: await encryptCPF('11111111111'),
      passwordHash: testPasswordHash,
      name: 'João Silva - Escalante',
      matricula: '100001',
      role: UserRole.ADMIN,
      ala: Ala.ALA_1,
      isFirstLogin: false,
    },
  });

  const escalante2 = await prisma.user.create({
    data: {
      rg: '22222',
      cpfEncrypted: await encryptCPF('22222222222'),
      passwordHash: testPasswordHash,
      name: 'Maria Santos - Escalante',
      matricula: '100002',
      role: UserRole.ADMIN,
      ala: Ala.ALA_2,
      isFirstLogin: false,
    },
  });

  // Create regular users for each Ala
  console.log('👥 Creating regular users...');
  
  // Ala 1 users
  const ala1Users = await Promise.all([
    prisma.user.create({
      data: {
        rg: '10001',
        cpfEncrypted: await encryptCPF('10001000100'),
        passwordHash: testPasswordHash,
        name: 'Carlos Oliveira',
        matricula: '200001',
        role: UserRole.USER,
        ala: Ala.ALA_1,
        isFirstLogin: false,
      },
    }),
    prisma.user.create({
      data: {
        rg: '10002',
        cpfEncrypted: await encryptCPF('10002000200'),
        passwordHash: testPasswordHash,
        name: 'Ana Costa',
        matricula: '200002',
        role: UserRole.USER,
        ala: Ala.ALA_1,
        isFirstLogin: false,
      },
    }),
  ]);

  // Ala 2 users
  const ala2Users = await Promise.all([
    prisma.user.create({
      data: {
        rg: '20001',
        cpfEncrypted: await encryptCPF('20001000100'),
        passwordHash: testPasswordHash,
        name: 'Pedro Almeida',
        matricula: '200003',
        role: UserRole.USER,
        ala: Ala.ALA_2,
        isFirstLogin: false,
      },
    }),
    prisma.user.create({
      data: {
        rg: '20002',
        cpfEncrypted: await encryptCPF('20002000200'),
        passwordHash: testPasswordHash,
        name: 'Juliana Ferreira',
        matricula: '200004',
        role: UserRole.USER,
        ala: Ala.ALA_2,
        isFirstLogin: false,
      },
    }),
  ]);

  // Ala 3 users
  const ala3Users = await Promise.all([
    prisma.user.create({
      data: {
        rg: '30001',
        cpfEncrypted: await encryptCPF('30001000100'),
        passwordHash: testPasswordHash,
        name: 'Roberto Lima',
        matricula: '200005',
        role: UserRole.USER,
        ala: Ala.ALA_3,
        isFirstLogin: false,
      },
    }),
    prisma.user.create({
      data: {
        rg: '30002',
        cpfEncrypted: await encryptCPF('30002000200'),
        passwordHash: testPasswordHash,
        name: 'Fernanda Souza',
        matricula: '200006',
        role: UserRole.USER,
        ala: Ala.ALA_3,
        isFirstLogin: false,
      },
    }),
  ]);

  // Ala 4 users
  const ala4Users = await Promise.all([
    prisma.user.create({
      data: {
        rg: '40001',
        cpfEncrypted: await encryptCPF('40001000100'),
        passwordHash: testPasswordHash,
        name: 'Marcos Pereira',
        matricula: '200007',
        role: UserRole.USER,
        ala: Ala.ALA_4,
        isFirstLogin: false,
      },
    }),
    prisma.user.create({
      data: {
        rg: '40002',
        cpfEncrypted: await encryptCPF('40002000200'),
        passwordHash: testPasswordHash,
        name: 'Patrícia Rocha',
        matricula: '200008',
        role: UserRole.USER,
        ala: Ala.ALA_4,
        isFirstLogin: false,
      },
    }),
  ]);

  // Expediente users
  const expedienteUsers = await Promise.all([
    prisma.user.create({
      data: {
        rg: '50001',
        cpfEncrypted: await encryptCPF('50001000100'),
        passwordHash: testPasswordHash,
        name: 'Lucas Martins',
        matricula: '200009',
        role: UserRole.USER,
        ala: Ala.EXPEDIENTE,
        isFirstLogin: false,
      },
    }),
    prisma.user.create({
      data: {
        rg: '50002',
        cpfEncrypted: await encryptCPF('50002000200'),
        passwordHash: testPasswordHash,
        name: 'Camila Dias',
        matricula: '200010',
        role: UserRole.USER,
        ala: Ala.EXPEDIENTE,
        isFirstLogin: false,
      },
    }),
  ]);

  // Create sample permutas in different statuses
  console.log('📋 Creating sample permutas...');
  
  // Permuta 1: Pendente de Substituto
  const permuta1 = await prisma.permuta.create({
    data: {
      requesterId: ala1Users[0].id,
      dateOut: new Date('2025-12-15'),
      dateIn: new Date('2025-12-15'),
      permutaType: PermutaType.SERVICO_24H,
      status: PermutaStatus.PENDENTE_SUBSTITUTO,
    },
  });

  await prisma.permutaHistory.create({
    data: {
      permutaId: permuta1.id,
      actorId: ala1Users[0].id,
      action: 'Permuta criada',
      description: 'Permuta criada sem substituto definido',
    },
  });

  // Permuta 2: Aguardando Assinatura Solicitante
  const permuta2 = await prisma.permuta.create({
    data: {
      requesterId: ala2Users[0].id,
      substituteId: ala2Users[1].id,
      dateOut: new Date('2025-12-20'),
      dateIn: new Date('2025-12-20'),
      permutaType: PermutaType.SERVICO_24H,
      status: PermutaStatus.AGUARDANDO_ASSINATURA_SOLICITANTE,
    },
  });

  await prisma.permutaHistory.createMany({
    data: [
      {
        permutaId: permuta2.id,
        actorId: ala2Users[0].id,
        action: 'Permuta criada',
        description: 'Permuta criada com substituto definido',
      },
      {
        permutaId: permuta2.id,
        actorId: ala2Users[1].id,
        action: 'Substituto atribuído',
        description: `${ala2Users[1].name} foi definido como substituto`,
      },
    ],
  });

  // Permuta 3: Homologado
  const permuta3 = await prisma.permuta.create({
    data: {
      requesterId: ala3Users[0].id,
      substituteId: ala3Users[1].id,
      dateOut: new Date('2025-12-10'),
      dateIn: new Date('2025-12-10'),
      permutaType: PermutaType.SERVICO_24H,
      status: PermutaStatus.HOMOLOGADO,
      homologatedBy: escalante1.id,
      homologatedAt: new Date(),
      documentUrl: '/documents/permuta-3.pdf',
    },
  });

  await prisma.permutaHistory.createMany({
    data: [
      {
        permutaId: permuta3.id,
        actorId: ala3Users[0].id,
        action: 'Permuta criada',
        description: 'Permuta criada com substituto definido',
      },
      {
        permutaId: permuta3.id,
        actorId: ala3Users[0].id,
        action: 'Documento assinado',
        description: 'Solicitante assinou o documento',
      },
      {
        permutaId: permuta3.id,
        actorId: ala3Users[1].id,
        action: 'Documento assinado',
        description: 'Substituto assinou o documento',
      },
      {
        permutaId: permuta3.id,
        actorId: escalante1.id,
        action: 'Permuta homologada',
        description: `Homologada por ${escalante1.name}`,
      },
    ],
  });

  // Create notifications
  console.log('🔔 Creating sample notifications...');
  await prisma.notification.createMany({
    data: [
      {
        userId: ala2Users[1].id,
        message: 'Você foi designado como substituto em uma permuta',
        type: 'SUBSTITUTE_ASSIGNED',
        relatedPermutaId: permuta2.id,
        isRead: false,
      },
      {
        userId: ala3Users[0].id,
        message: 'Sua permuta foi homologada',
        type: 'HOMOLOGATED',
        relatedPermutaId: permuta3.id,
        isRead: false,
      },
      {
        userId: ala3Users[1].id,
        message: 'Sua permuta foi homologada',
        type: 'HOMOLOGATED',
        relatedPermutaId: permuta3.id,
        isRead: false,
      },
    ],
  });

  // Create month status entries
  console.log('📅 Creating month status entries...');
  await prisma.monthStatus.createMany({
    data: [
      {
        year: 2025,
        month: 12,
        status: 'OPEN',
      },
      {
        year: 2026,
        month: 1,
        status: 'OPEN',
      },
      {
        year: 2025,
        month: 11,
        status: 'LOCKED',
        lockedBy: escalante1.id,
        lockedAt: new Date('2025-11-25'),
      },
    ],
  });

  // Create audit logs
  console.log('📝 Creating audit logs...');
  await prisma.auditLog.createMany({
    data: [
      {
        userId: superAdmin.id,
        actionType: 'LOGIN',
        description: 'Super admin logged in',
        ipAddress: '127.0.0.1',
      },
      {
        userId: escalante1.id,
        actionType: 'MONTH_LOCK',
        entityType: 'month_status',
        description: 'Locked month 11/2025',
        ipAddress: '127.0.0.1',
      },
      {
        userId: ala3Users[0].id,
        actionType: 'PERMUTA_CREATE',
        entityType: 'permuta',
        entityId: permuta3.id,
        description: 'Created permuta request',
        ipAddress: '127.0.0.1',
      },
      {
        userId: escalante1.id,
        actionType: 'PERMUTA_HOMOLOGATE',
        entityType: 'permuta',
        entityId: permuta3.id,
        description: 'Homologated permuta',
        ipAddress: '127.0.0.1',
      },
    ],
  });

  console.log('✅ Database seeding completed successfully!');
  console.log('\n📊 Summary:');
  console.log(`   - Super Admin: RG 54444, senha 0000`);
  console.log(`   - Escalantes: 2 (RG 11111, 22222, senha senha123)`);
  console.log(`   - Regular Users: 10 (senha senha123)`);
  console.log(`   - Permutas: 3 (various statuses)`);
  console.log(`   - Notifications: 3`);
  console.log(`   - Audit Logs: 4`);
  console.log(`   - Month Status: 3`);
}

// Helper function to simulate CPF encryption (in production, use proper encryption)
async function encryptCPF(cpf: string): Promise<string> {
  // For now, we'll just hash it with bcrypt
  // In production, use proper encryption (AES-256) with a separate encryption key
  return bcrypt.hash(cpf, 12);
}

main()
  .catch((e) => {
    console.error('❌ Error during seeding:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
