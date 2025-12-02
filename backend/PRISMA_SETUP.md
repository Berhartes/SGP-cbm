# Prisma ORM Setup - Complete Guide

This document provides a comprehensive guide to the Prisma ORM configuration for the SGP Bombeiros system.

## Overview

Prisma is configured with:
- **Database**: PostgreSQL 14+
- **Connection Pooling**: Automatic with configurable limits
- **Type Safety**: Full TypeScript support
- **Migrations**: Version-controlled schema changes
- **Seeding**: Automated test data generation

## Project Structure

```
backend/
├── prisma/
│   ├── schema.prisma          # Database schema definition
│   ├── seed.ts                # Database seeding script
│   └── migrations/            # Migration history
├── src/
│   └── lib/
│       └── prisma.ts          # Prisma client instance
└── .env                       # Environment configuration
```

## Schema Overview

### Users and Authentication
- **users**: Military personnel with roles (SUPERADMIN, ADMIN, USER)
- **sessions**: JWT-based session management
- **audit_logs**: Complete audit trail

### Permuta Management
- **permutas**: Service exchange requests with workflow states
- **permuta_history**: Detailed action history
- **month_status**: Calendar month access control

### Expediente Support
- **expediente_config**: Work schedule configuration (3-4 days/week, 1-2 services/month)
- **expediente_services**: 24h service tracking

### Notifications
- **notifications**: User notifications for events

## Data Models

### User Model
```typescript
{
  id: number
  rg: string (unique)
  cpfEncrypted: string
  passwordHash: string
  name: string
  matricula: string (unique)
  role: SUPERADMIN | ADMIN | USER
  ala: ALA_1 | ALA_2 | ALA_3 | ALA_4 | EXPEDIENTE
  isFirstLogin: boolean
  isLocked: boolean
  lockedUntil?: Date
  failedLoginAttempts: number
}
```

### Permuta Model
```typescript
{
  id: number
  requesterId: number
  substituteId?: number
  dateOut: Date
  dateIn: Date
  permutaType: SERVICO_24H | EXPEDIENTE
  status: PermutaStatus
  documentUrl?: string
  homologatedBy?: number
  homologatedAt?: Date
}
```

### Permuta Status Flow
1. `PENDENTE_SUBSTITUTO` - Waiting for substitute
2. `AGUARDANDO_ASSINATURA_SOLICITANTE` - Requester needs to sign
3. `AGUARDANDO_ASSINATURA_SUBSTITUTO` - Substitute needs to sign
4. `AGUARDANDO_HOMOLOGACAO` - Waiting for escalante approval
5. `HOMOLOGADO` - Approved and finalized
6. `CANCELADO` - Cancelled

## Indexes

Optimized indexes for common queries:

### User Indexes
- `rg` - Login lookups
- `role` - Permission checks
- `ala` - Filtering by ala

### Permuta Indexes
- `requesterId` - User's permutas
- `substituteId` - Substitute assignments
- `status` - Status filtering
- `permutaType` - Type filtering
- `(dateOut, dateIn)` - Date range queries

### Audit Log Indexes
- `userId` - User activity
- `actionType` - Action filtering
- `createdAt DESC` - Chronological queries
- `(entityType, entityId)` - Entity tracking

## Connection Pooling

Prisma manages connection pooling automatically:

### Default Configuration
```
Pool Size: 10 connections
Connection Timeout: 10 seconds
Pool Timeout: 10 seconds
```

### Custom Configuration
Adjust via DATABASE_URL:
```env
DATABASE_URL="postgresql://user:pass@host:5432/db?connection_limit=20&pool_timeout=20"
```

### Production Recommendations
- **Small apps**: 10-20 connections
- **Medium apps**: 20-50 connections
- **Large apps**: 50-100 connections
- **Formula**: `(num_physical_cpus * 2) + effective_spindle_count`

## Usage Examples

### Basic Queries

```typescript
import prisma from './lib/prisma';

// Find user by RG
const user = await prisma.user.findUnique({
  where: { rg: '54444' }
});

// Create permuta
const permuta = await prisma.permuta.create({
  data: {
    requesterId: 1,
    substituteId: 2,
    dateOut: new Date('2025-12-15'),
    dateIn: new Date('2025-12-15'),
    permutaType: 'SERVICO_24H',
    status: 'AGUARDANDO_ASSINATURA_SOLICITANTE'
  }
});

// Query with relations
const permutaWithDetails = await prisma.permuta.findUnique({
  where: { id: 1 },
  include: {
    requester: true,
    substitute: true,
    history: {
      orderBy: { createdAt: 'desc' }
    }
  }
});
```

### Complex Queries

```typescript
// Get user's permutas (as requester or substitute)
const userPermutas = await prisma.permuta.findMany({
  where: {
    OR: [
      { requesterId: userId },
      { substituteId: userId }
    ]
  },
  include: {
    requester: true,
    substitute: true
  },
  orderBy: { createdAt: 'desc' }
});

// Get pending permutas for quadro geral
const pendingPermutas = await prisma.permuta.findMany({
  where: {
    status: 'PENDENTE_SUBSTITUTO'
  },
  include: {
    requester: {
      select: {
        id: true,
        name: true,
        ala: true
      }
    }
  }
});

// Audit log query with filters
const auditLogs = await prisma.auditLog.findMany({
  where: {
    actionType: 'PERMUTA_CREATE',
    createdAt: {
      gte: new Date('2025-01-01'),
      lte: new Date('2025-12-31')
    }
  },
  include: {
    user: {
      select: {
        name: true,
        rg: true
      }
    }
  },
  orderBy: { createdAt: 'desc' },
  take: 100
});
```

### Transactions

```typescript
// Atomic operations
const result = await prisma.$transaction(async (tx) => {
  // Update permuta status
  const permuta = await tx.permuta.update({
    where: { id: permutaId },
    data: { status: 'HOMOLOGADO' }
  });

  // Create history entry
  await tx.permutaHistory.create({
    data: {
      permutaId: permuta.id,
      actorId: escalanteId,
      action: 'Permuta homologada',
      description: 'Homologada pelo escalante'
    }
  });

  // Create notifications
  await tx.notification.createMany({
    data: [
      {
        userId: permuta.requesterId,
        message: 'Sua permuta foi homologada',
        type: 'HOMOLOGATED',
        relatedPermutaId: permuta.id
      },
      {
        userId: permuta.substituteId!,
        message: 'Sua permuta foi homologada',
        type: 'HOMOLOGATED',
        relatedPermutaId: permuta.id
      }
    ]
  });

  return permuta;
});
```

## Seeding

The seed script creates:
- 1 Super Admin (RG 54444, senha 0000)
- 2 Escalantes (Admins)
- 10 Regular Users (2 per ala)
- 3 Sample Permutas (various statuses)
- Sample notifications and audit logs
- Month status entries
- Expediente configuration

Run seeding:
```bash
npm run prisma:seed
```

## Migration Workflow

### Development
1. Modify `schema.prisma`
2. Run `npm run prisma:migrate`
3. Enter migration name when prompted
4. Review generated SQL
5. Test the migration

### Production
1. Test migration in staging
2. Backup production database
3. Run `npx prisma migrate deploy`
4. Verify application functionality

## Performance Tips

### 1. Use Select to Limit Fields
```typescript
// Bad - fetches all fields
const users = await prisma.user.findMany();

// Good - only needed fields
const users = await prisma.user.findMany({
  select: {
    id: true,
    name: true,
    rg: true
  }
});
```

### 2. Batch Operations
```typescript
// Bad - multiple queries
for (const userId of userIds) {
  await prisma.notification.create({ data: { userId, ... } });
}

// Good - single query
await prisma.notification.createMany({
  data: userIds.map(userId => ({ userId, ... }))
});
```

### 3. Use Indexes
All frequently queried fields have indexes. Check query performance:
```typescript
// Enable query logging in development
const prisma = new PrismaClient({
  log: ['query']
});
```

### 4. Connection Pooling
Monitor pool usage and adjust `connection_limit` based on load.

## Security Considerations

### 1. Parameterized Queries
Prisma automatically uses parameterized queries - SQL injection is prevented.

### 2. Sensitive Data
- CPF is encrypted (bcrypt for now, should use AES-256 in production)
- Passwords are hashed with bcrypt (12 salt rounds)
- Session tokens are cryptographically secure

### 3. Audit Trail
All critical operations are logged in `audit_logs` table.

## Troubleshooting

### Connection Issues
```typescript
// Test connection
await prisma.$connect();
await prisma.$queryRaw`SELECT 1`;
```

### Schema Drift
```bash
# Check for drift
npx prisma migrate status

# Force sync (⚠️ use with caution)
npx prisma db push
```

### Performance Issues
```bash
# Analyze slow queries
npx prisma studio
# Check indexes in PostgreSQL
# EXPLAIN ANALYZE your queries
```

### Reset Database
```bash
# ⚠️ Destroys all data
npm run db:reset
```

## Additional Resources

- [Prisma Documentation](https://www.prisma.io/docs)
- [Prisma Best Practices](https://www.prisma.io/docs/guides/performance-and-optimization)
- [PostgreSQL Documentation](https://www.postgresql.org/docs/)
- [Connection Pooling Guide](https://www.prisma.io/docs/guides/performance-and-optimization/connection-management)

## Next Steps

After completing this setup:
1. ✅ Prisma ORM configured
2. ✅ Database schema defined
3. ✅ Migrations ready
4. ✅ Seed data prepared
5. ✅ Connection pooling configured

Next task: Implement data access layer (Repositories)
