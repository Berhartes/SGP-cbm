# Database Schema Diagram

## Entity Relationship Diagram

```
┌─────────────────────────────────────────────────────────────────────────┐
│                              USERS TABLE                                 │
├─────────────────────────────────────────────────────────────────────────┤
│ id (PK)                                                                  │
│ rg (UNIQUE)                    ┌──────────────────────────────────┐    │
│ cpfEncrypted                   │  UserRole ENUM                    │    │
│ passwordHash                   │  - SUPERADMIN                     │    │
│ name                           │  - ADMIN                          │    │
│ matricula (UNIQUE)             │  - USER                           │    │
│ role ────────────────────────> └──────────────────────────────────┘    │
│ ala ──────────────────────────> ┌──────────────────────────────────┐   │
│ isFirstLogin                    │  Ala ENUM                         │   │
│ isLocked                        │  - ALA_1                          │   │
│ lockedUntil                     │  - ALA_2                          │   │
│ failedLoginAttempts             │  - ALA_3                          │   │
│ createdAt                       │  - ALA_4                          │   │
│ updatedAt                       │  - EXPEDIENTE                     │   │
└─────────────────────────────────└──────────────────────────────────┘───┘
         │
         │ 1:N
         ├──────────────────────────────────────────────────────────┐
         │                                                           │
         ▼                                                           ▼
┌──────────────────────┐                                  ┌──────────────────────┐
│   SESSIONS TABLE     │                                  │  AUDIT_LOGS TABLE    │
├──────────────────────┤                                  ├──────────────────────┤
│ id (PK)              │                                  │ id (PK)              │
│ userId (FK) ─────────┤                                  │ userId (FK) ─────────┤
│ token (UNIQUE)       │                                  │ actionType           │
│ ipAddress            │                                  │ entityType           │
│ userAgent            │                                  │ entityId             │
│ expiresAt            │                                  │ description          │
│ createdAt            │                                  │ ipAddress            │
└──────────────────────┘                                  │ metadata (JSONB)     │
                                                          │ createdAt            │
                                                          └──────────────────────┘

         │
         │ 1:N
         ├──────────────────────────────────────────────────────────┐
         │                                                           │
         ▼                                                           ▼
┌──────────────────────┐                                  ┌──────────────────────┐
│ NOTIFICATIONS TABLE  │                                  │  MONTH_STATUS TABLE  │
├──────────────────────┤                                  ├──────────────────────┤
│ id (PK)              │                                  │ id (PK)              │
│ userId (FK) ─────────┤                                  │ year                 │
│ message              │                                  │ month                │
│ type ────────────────┼──> NotificationType ENUM         │ status ──────────────┼──> MonthStatusEnum
│ isRead               │    - PERMUTA_CREATED             │ lockedBy (FK) ───────┤    - OPEN
│ relatedPermutaId (FK)│    - SUBSTITUTE_ASSIGNED         │ lockedAt             │    - LOCKED
│ createdAt            │    - SIGNATURE_REQUIRED          └──────────────────────┘
└──────────────────────┘    - HOMOLOGATED
         │                  - ROLE_CHANGED
         │
         │ N:1
         ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                            PERMUTAS TABLE                                │
├─────────────────────────────────────────────────────────────────────────┤
│ id (PK)                                                                  │
│ requesterId (FK) ──────────> users.id                                   │
│ substituteId (FK) ─────────> users.id (nullable)                        │
│ dateOut                                                                  │
│ dateIn                                                                   │
│ permutaType ───────────────> ┌──────────────────────────────────┐      │
│ status ────────────────────> │  PermutaType ENUM                 │      │
│ documentUrl                  │  - SERVICO_24H                    │      │
│ homologatedBy (FK) ────────> │  - EXPEDIENTE                     │      │
│ homologatedAt                └──────────────────────────────────┘      │
│ createdAt                    ┌──────────────────────────────────┐      │
│ updatedAt                    │  PermutaStatus ENUM               │      │
└──────────────────────────────│  - PENDENTE_SUBSTITUTO            │──────┘
         │                     │  - AGUARDANDO_ASSINATURA_...      │
         │ 1:N                 │  - AGUARDANDO_HOMOLOGACAO         │
         ▼                     │  - HOMOLOGADO                     │
┌──────────────────────┐       │  - CANCELADO                      │
│ PERMUTA_HISTORY      │       └──────────────────────────────────┘
├──────────────────────┤
│ id (PK)              │
│ permutaId (FK) ──────┤
│ actorId (FK) ────────┼──> users.id
│ action               │
│ description          │
│ createdAt            │
└──────────────────────┘


┌─────────────────────────────────────────────────────────────────────────┐
│                      EXPEDIENTE CONFIGURATION                            │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  ┌──────────────────────────┐         ┌──────────────────────────┐     │
│  │ EXPEDIENTE_CONFIG TABLE  │         │ EXPEDIENTE_SERVICES      │     │
│  ├──────────────────────────┤         ├──────────────────────────┤     │
│  │ id (PK)                  │         │ id (PK)                  │     │
│  │ weekdaysPerWeek (3 or 4) │         │ userId (FK) ─────────────┼──>  │
│  │ servicesPerMonth (1 or 2)│         │ serviceDate              │     │
│  │ activeWeekdays (array)   │         │ year                     │     │
│  │ createdAt                │         │ month                    │     │
│  │ updatedAt                │         │ isCompleted              │     │
│  └──────────────────────────┘         │ createdAt                │     │
│                                        └──────────────────────────┘     │
└─────────────────────────────────────────────────────────────────────────┘
```

## Relationship Summary

### User Relationships (1:N)
```
User ──< Session
User ──< AuditLog
User ──< Notification
User ──< MonthStatus (as locker)
User ──< ExpedienteService
User ──< Permuta (as requester)
User ──< Permuta (as substitute)
User ──< Permuta (as homologator)
User ──< PermutaHistory (as actor)
```

### Permuta Relationships
```
Permuta ──< PermutaHistory (1:N)
Permuta ──< Notification (1:N)
```

## Key Constraints

### Unique Constraints
```
users.rg                    → Each RG is unique
users.matricula             → Each matricula is unique
sessions.token              → Each session token is unique
month_status.(year, month)  → One status per month
expediente_services.(userId, year, month, serviceDate) → One service per date
```

### Foreign Key Cascade Rules
```
sessions.userId             → CASCADE on delete
notifications.userId        → CASCADE on delete
permuta_history.permutaId   → CASCADE on delete
audit_logs.userId           → SET NULL on delete
permutas.substituteId       → SET NULL on delete
```

## Index Strategy

### High-Priority Indexes (Most Frequent Queries)
```
users(rg)                   → Login lookups
users(role)                 → Permission checks
users(ala)                  → Ala filtering
sessions(token)             → Session validation
permutas(status)            → Status filtering
permutas(requesterId)       → User's permutas
permutas(substituteId)      → Substitute assignments
```

### Medium-Priority Indexes
```
audit_logs(userId)          → User activity
audit_logs(createdAt DESC)  → Chronological queries
notifications(userId)       → User notifications
notifications(isRead)       → Unread filtering
permuta_history(permutaId)  → Permuta history
```

### Composite Indexes
```
permutas(dateOut, dateIn)   → Date range queries
audit_logs(entityType, entityId) → Entity tracking
month_status(year, month)   → Month lookups
expediente_services(year, month) → Service queries
```

## Data Flow Examples

### Permuta Creation Flow
```
1. User creates permuta
   ↓
2. Insert into permutas table
   ↓
3. Insert into permuta_history (creation event)
   ↓
4. Insert into audit_logs (PERMUTA_CREATE)
   ↓
5. If substitute defined:
   - Insert into notifications (SUBSTITUTE_ASSIGNED)
```

### Authentication Flow
```
1. User submits RG + password
   ↓
2. Query users table by RG
   ↓
3. Verify password hash
   ↓
4. Check isLocked and lockedUntil
   ↓
5. Create session token
   ↓
6. Insert into sessions table
   ↓
7. Insert into audit_logs (LOGIN)
```

### Homologation Flow
```
1. Escalante homologates permuta
   ↓
2. Update permutas (status, homologatedBy, homologatedAt)
   ↓
3. Insert into permuta_history (homologation event)
   ↓
4. Insert into audit_logs (PERMUTA_HOMOLOGATE)
   ↓
5. Insert into notifications (2x - requester + substitute)
```

## Storage Estimates

### Small Deployment (100 users, 1 year)
```
users:                ~10 KB
sessions:             ~50 KB (active sessions)
permutas:             ~500 KB (5000 permutas)
permuta_history:      ~2 MB (25000 history entries)
audit_logs:           ~5 MB (50000 log entries)
notifications:        ~1 MB (10000 notifications)
month_status:         ~1 KB (12 months)
expediente_*:         ~10 KB

Total: ~8.5 MB
```

### Medium Deployment (500 users, 3 years)
```
users:                ~50 KB
sessions:             ~250 KB
permutas:             ~7.5 MB (75000 permutas)
permuta_history:      ~30 MB (375000 history entries)
audit_logs:           ~75 MB (750000 log entries)
notifications:        ~15 MB (150000 notifications)
month_status:         ~3 KB (36 months)
expediente_*:         ~50 KB

Total: ~128 MB
```

### Large Deployment (2000 users, 5 years)
```
users:                ~200 KB
sessions:             ~1 MB
permutas:             ~50 MB (500000 permutas)
permuta_history:      ~200 MB (2500000 history entries)
audit_logs:           ~500 MB (5000000 log entries)
notifications:        ~100 MB (1000000 notifications)
month_status:         ~5 KB (60 months)
expediente_*:         ~200 KB

Total: ~851 MB
```

## Performance Considerations

### Query Optimization
- All foreign keys are indexed
- Frequently filtered columns have indexes
- Composite indexes for common query patterns
- JSONB for flexible metadata (audit_logs)

### Connection Pooling
- Default: 10 connections
- Recommended for production: 20-50 connections
- Monitor pool usage and adjust as needed

### Maintenance
- Regular VACUUM for PostgreSQL
- Analyze query performance monthly
- Archive old audit logs (>1 year)
- Monitor table sizes and index usage
