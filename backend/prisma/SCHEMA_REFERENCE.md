# Database Schema Quick Reference

## Tables Overview

| Table | Purpose | Key Fields |
|-------|---------|------------|
| users | Military personnel | rg, role, ala |
| permutas | Service exchanges | status, dateOut, dateIn |
| permuta_history | Permuta audit trail | permutaId, action |
| sessions | Authentication | token, expiresAt |
| audit_logs | System audit trail | actionType, userId |
| notifications | User notifications | userId, type, isRead |
| month_status | Calendar control | year, month, status |
| expediente_config | Work schedule config | weekdaysPerWeek, servicesPerMonth |
| expediente_services | 24h service tracking | userId, serviceDate |

## Enums

### UserRole
- `SUPERADMIN` - Full system access (RG 54444)
- `ADMIN` - Escalante with management privileges
- `USER` - Regular military personnel

### Ala
- `ALA_1` - Ala 1
- `ALA_2` - Ala 2
- `ALA_3` - Ala 3
- `ALA_4` - Ala 4
- `EXPEDIENTE` - Expediente (weekday + monthly 24h services)

### PermutaType
- `SERVICO_24H` - Regular 24-hour service exchange
- `EXPEDIENTE` - Expediente weekday exchange

### PermutaStatus
- `PENDENTE_SUBSTITUTO` - Waiting for substitute
- `AGUARDANDO_ASSINATURA_SOLICITANTE` - Requester must sign
- `AGUARDANDO_ASSINATURA_SUBSTITUTO` - Substitute must sign
- `AGUARDANDO_HOMOLOGACAO` - Waiting for escalante approval
- `HOMOLOGADO` - Approved and finalized
- `CANCELADO` - Cancelled

### MonthStatusEnum
- `OPEN` - Month is open for permuta creation
- `LOCKED` - Month is locked (escalante only)

### NotificationType
- `PERMUTA_CREATED` - New permuta created
- `SUBSTITUTE_ASSIGNED` - User assigned as substitute
- `SIGNATURE_REQUIRED` - Signature needed
- `HOMOLOGATED` - Permuta approved
- `ROLE_CHANGED` - User role modified

## Relationships

### User Relations
```
User (1) ----< (N) Permuta (as requester)
User (1) ----< (N) Permuta (as substitute)
User (1) ----< (N) Permuta (as homologator)
User (1) ----< (N) Session
User (1) ----< (N) AuditLog
User (1) ----< (N) Notification
User (1) ----< (N) PermutaHistory
User (1) ----< (N) MonthStatus
User (1) ----< (N) ExpedienteService
```

### Permuta Relations
```
Permuta (1) ----< (N) PermutaHistory
Permuta (1) ----< (N) Notification
```

## Common Queries

### Authentication
```sql
-- Find user by RG
SELECT * FROM users WHERE rg = '54444';

-- Check active session
SELECT * FROM sessions 
WHERE token = 'xxx' AND expires_at > NOW();
```

### Permutas
```sql
-- Get user's permutas
SELECT * FROM permutas 
WHERE requester_id = 1 OR substitute_id = 1;

-- Get pending permutas (quadro geral)
SELECT * FROM permutas 
WHERE status = 'Pendente de Substituto';

-- Get permutas by date
SELECT * FROM permutas 
WHERE date_out = '2025-12-15';
```

### Audit Trail
```sql
-- Get user activity
SELECT * FROM audit_logs 
WHERE user_id = 1 
ORDER BY created_at DESC;

-- Get permuta history
SELECT * FROM permuta_history 
WHERE permuta_id = 1 
ORDER BY created_at DESC;
```

### Notifications
```sql
-- Get unread notifications
SELECT * FROM notifications 
WHERE user_id = 1 AND is_read = false 
ORDER BY created_at DESC;
```

### Calendar
```sql
-- Check month status
SELECT * FROM month_status 
WHERE year = 2025 AND month = 12;
```

### Expediente
```sql
-- Get Expediente config
SELECT * FROM expediente_config 
ORDER BY created_at DESC LIMIT 1;

-- Get user's 24h services
SELECT * FROM expediente_services 
WHERE user_id = 1 AND year = 2025 AND month = 12;
```

## Indexes

### Performance-Critical Indexes
```sql
-- User lookups
CREATE INDEX idx_users_rg ON users(rg);
CREATE INDEX idx_users_role ON users(role);
CREATE INDEX idx_users_ala ON users(ala);

-- Permuta queries
CREATE INDEX idx_permutas_requester ON permutas(requester_id);
CREATE INDEX idx_permutas_substitute ON permutas(substitute_id);
CREATE INDEX idx_permutas_status ON permutas(status);
CREATE INDEX idx_permutas_dates ON permutas(date_out, date_in);

-- Session lookups
CREATE INDEX idx_sessions_token ON sessions(token);
CREATE INDEX idx_sessions_expires ON sessions(expires_at);

-- Audit queries
CREATE INDEX idx_audit_logs_user ON audit_logs(user_id);
CREATE INDEX idx_audit_logs_created ON audit_logs(created_at DESC);

-- Notification queries
CREATE INDEX idx_notifications_user ON notifications(user_id);
CREATE INDEX idx_notifications_read ON notifications(is_read);
```

## Constraints

### Unique Constraints
- `users.rg` - Each RG is unique
- `users.matricula` - Each matricula is unique
- `sessions.token` - Each session token is unique
- `month_status.(year, month)` - One status per month
- `expediente_services.(userId, year, month, serviceDate)` - One service per date

### Check Constraints
- `users.role` - Must be SUPERADMIN, ADMIN, or USER
- `users.ala` - Must be 1, 2, 3, 4, or expediente
- `permutas.status` - Must be valid PermutaStatus
- `permutas.permuta_type` - Must be servico_24h or expediente
- `month_status.month` - Must be between 1 and 12
- `month_status.status` - Must be open or locked

### Foreign Key Constraints
All foreign keys have `ON DELETE CASCADE` or `ON DELETE SET NULL` as appropriate:
- Session deletion cascades when user is deleted
- Notification deletion cascades when user is deleted
- Permuta history deletion cascades when permuta is deleted

## Data Types

### Common Types
- `VARCHAR(20)` - RG, short identifiers
- `VARCHAR(50)` - Matricula, medium identifiers
- `VARCHAR(255)` - Names, encrypted data, hashes
- `VARCHAR(500)` - URLs, tokens
- `TEXT` - Descriptions, messages, long content
- `DATE` - Date-only fields (dateOut, dateIn, serviceDate)
- `TIMESTAMP` - Date+time fields (createdAt, updatedAt, expiresAt)
- `BOOLEAN` - Flags (isFirstLogin, isLocked, isRead)
- `INTEGER` - IDs, counts, numeric values
- `INTEGER[]` - Arrays (activeWeekdays)
- `JSONB` - Flexible metadata

## Default Values

- `created_at` - `CURRENT_TIMESTAMP`
- `updated_at` - `CURRENT_TIMESTAMP` (auto-updated)
- `is_first_login` - `true`
- `is_locked` - `false`
- `failed_login_attempts` - `0`
- `is_read` - `false`
- `is_completed` - `false`
- `permuta_type` - `SERVICO_24H`
- `role` - `USER`

## Calculated Fields

### Ala Calculation
Reference date: November 28, 2025 = Ala 4
Cycle: 4 days (Ala 1 → 2 → 3 → 4 → 1...)

```typescript
function calculateAla(date: Date): number {
  const refDate = new Date(2025, 10, 28); // Nov 28, 2025
  const refAla = 4;
  const daysDiff = Math.floor((date.getTime() - refDate.getTime()) / (1000 * 60 * 60 * 24));
  const ala = ((refAla - 1 + daysDiff) % 4) + 1;
  return ala < 1 ? ala + 4 : ala;
}
```

## Security Notes

### Encrypted Fields
- `cpf_encrypted` - Should use AES-256 in production (currently bcrypt)

### Hashed Fields
- `password_hash` - bcrypt with 12 salt rounds

### Sensitive Data
- Never log passwords or CPF in plaintext
- Always use parameterized queries (Prisma does this automatically)
- Audit all access to sensitive data

## Maintenance

### Regular Tasks
- Vacuum database weekly
- Analyze query performance monthly
- Review and archive old audit logs quarterly
- Backup database daily

### Monitoring
- Watch connection pool usage
- Monitor slow queries
- Track table sizes
- Alert on failed migrations
