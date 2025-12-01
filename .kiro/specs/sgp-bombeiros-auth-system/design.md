# Design Document - SGP Bombeiros Auth System

## Overview

O Sistema de Gestão de Permutas (SGP) dos Bombeiros será construído como uma aplicação web moderna e escalável, utilizando React para o frontend e Node.js/Express para o backend, com PostgreSQL como banco de dados relacional. O sistema implementará autenticação robusta baseada em RG/CPF, gerenciamento hierárquico de usuários (Super Admin → Escalantes → Militares), fluxo completo de permutas com assinatura digital, e auditoria completa de todas as ações.

A arquitetura seguirá o padrão de camadas (layered architecture) com separação clara entre apresentação, lógica de negócio e acesso a dados, garantindo manutenibilidade e extensibilidade para futuras funcionalidades.

## Architecture

### High-Level Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     CLIENT LAYER (React)                     │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐      │
│  │ Auth Module  │  │ Permuta UI   │  │ Admin Panel  │      │
│  └──────────────┘  └──────────────┘  └──────────────┘      │
└─────────────────────────────────────────────────────────────┘
                            │ HTTPS/REST API
┌─────────────────────────────────────────────────────────────┐
│                  API LAYER (Express/Node.js)                 │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐      │
│  │ Auth Routes  │  │ Permuta API  │  │ Admin API    │      │
│  └──────────────┘  └──────────────┘  └──────────────┘      │
└─────────────────────────────────────────────────────────────┘
                            │
┌─────────────────────────────────────────────────────────────┐
│                    BUSINESS LOGIC LAYER                      │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐      │
│  │ Auth Service │  │ Permuta Svc  │  │ Audit Service│      │
│  └──────────────┘  └──────────────┘  └──────────────┘      │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐      │
│  │ User Service │  │ Calendar Svc │  │ Notif Service│      │
│  └──────────────┘  └──────────────┘  └──────────────┘      │
└─────────────────────────────────────────────────────────────┘
                            │
┌─────────────────────────────────────────────────────────────┐
│                    DATA ACCESS LAYER                         │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐      │
│  │ User Repo    │  │ Permuta Repo │  │ Audit Repo   │      │
│  └──────────────┘  └──────────────┘  └──────────────┘      │
└─────────────────────────────────────────────────────────────┘
                            │
┌─────────────────────────────────────────────────────────────┐
│                  DATABASE (PostgreSQL)                       │
│  users | permutas | audit_logs | sessions | notifications   │
└─────────────────────────────────────────────────────────────┘
```

### Technology Stack

**Frontend:**
- React 18+ with TypeScript
- TailwindCSS for styling
- React Router for navigation
- Axios for HTTP requests
- Lucide React for icons
- React Query for state management and caching

**Backend:**
- Node.js 18+ with Express
- TypeScript for type safety
- PostgreSQL 14+ for database
- Prisma ORM for database access
- bcrypt for password hashing
- jsonwebtoken for session management
- express-validator for input validation

**Infrastructure:**
- Docker for containerization
- Nginx as reverse proxy
- Let's Encrypt for SSL/TLS
- PM2 for process management

## Components and Interfaces

### Frontend Components

#### 1. Authentication Module

**LoginScreen Component**
- Handles RG/CPF authentication
- Displays error messages for invalid credentials
- Implements account lockout after 3 failed attempts
- Redirects to password change on first login

```typescript
interface LoginScreenProps {
  onLogin: (user: User) => void;
}

interface LoginFormData {
  rg: string;
  password: string;
}
```

**PasswordChangeModal Component**
- Forces password change on first login
- Validates password strength (8+ chars, letters + numbers)
- Confirms password match

```typescript
interface PasswordChangeProps {
  user: User;
  onComplete: () => void;
}
```

#### 2. Permuta Management Module

**CalendarView Component**
- Displays monthly calendar with ala rotation
- Highlights user's service dates
- Shows month lock status
- Supports grid and list view modes
- Filters visible alas

```typescript
interface CalendarViewProps {
  currentUser: User;
  monthStatus: Record<string, 'open' | 'locked'>;
  onSelectDate: (date: string) => void;
  onMonthStatusChange: (month: string, status: string) => void;
}
```

**PermutaForm Component**
- Creates new permuta requests
- Validates date belongs to user's ala
- Allows selecting substitute or marking as pending
- Generates unique request ID

```typescript
interface PermutaFormProps {
  dateStr: string;
  currentUser: User;
  onSubmit: (request: PermutaRequest) => void;
  onClose: () => void;
}
```

**PermutaList Component**
- Displays permutas with filtering
- Shows status badges and action buttons
- Highlights requests needing user action
- Supports "Minhas Permutas" and "Quadro Geral" views

```typescript
interface PermutaListProps {
  requests: PermutaRequest[];
  currentUser: User;
  filters: FilterOptions;
  onVolunteer: (requestId: number) => void;
  onSign: (requestId: number) => void;
}
```

**SignatureFlow Component**
- Guides user through 3-step signature process
- Downloads PDF document
- Opens Gov.br assinador
- Uploads signed document

```typescript
interface SignatureFlowProps {
  request: PermutaRequest;
  currentUser: User;
  onComplete: (file: File) => void;
  onCancel: () => void;
}
```

#### 3. Admin Module

**UserManagement Component** (Super Admin only)
- Lists all registered users
- Promotes/demotes escalantes
- Shows user roles and status
- Logs all role changes

```typescript
interface UserManagementProps {
  users: User[];
  onPromote: (userId: number) => void;
  onDemote: (userId: number) => void;
}
```

**AuditLogViewer Component**
- Displays chronological audit logs
- Filters by date, user, action type
- Exports logs for analysis

```typescript
interface AuditLogViewerProps {
  logs: AuditLog[];
  filters: AuditFilters;
  onExport: () => void;
}
```

### Backend Services

#### 1. AuthService

**Responsibilities:**
- Authenticate users with RG/CPF
- Manage session tokens (8-hour expiration)
- Handle password changes and recovery
- Implement account lockout mechanism
- Assign roles based on RG

**Key Methods:**
```typescript
class AuthService {
  async authenticate(rg: string, password: string): Promise<AuthResult>
  async createSession(userId: number): Promise<SessionToken>
  async validateSession(token: string): Promise<User | null>
  async changePassword(userId: number, newPassword: string): Promise<void>
  async recoverPassword(rg: string, cpf: string, matricula: string): Promise<void>
  async lockAccount(userId: number, duration: number): Promise<void>
  async isAccountLocked(userId: number): Promise<boolean>
}
```

#### 2. UserService

**Responsibilities:**
- Manage user accounts and profiles
- Handle role assignments (superadmin, admin, user)
- Validate user permissions
- Manage escalante designations

**Key Methods:**
```typescript
class UserService {
  async getUserByRG(rg: string): Promise<User | null>
  async createUser(userData: CreateUserDTO): Promise<User>
  async updateUserRole(userId: number, role: UserRole): Promise<void>
  async promoteToEscalante(userId: number, promotedBy: number): Promise<void>
  async demoteFromEscalante(userId: number, demotedBy: number): Promise<void>
  async getUsersByAla(ala: number): Promise<User[]>
  async getAllUsers(): Promise<User[]>
}
```

#### 3. PermutaService

**Responsibilities:**
- Create and manage permuta requests
- Handle status transitions
- Validate permuta rules (date belongs to ala, etc.)
- Generate unique request IDs
- Manage substitute assignments

**Key Methods:**
```typescript
class PermutaService {
  async createPermuta(data: CreatePermutaDTO): Promise<Permuta>
  async getPermutaById(id: number): Promise<Permuta | null>
  async getPermutasByUser(userId: number): Promise<Permuta[]>
  async getPendingSubstitutes(): Promise<Permuta[]>
  async volunteerAsSubstitute(permutaId: number, userId: number): Promise<void>
  async updateStatus(permutaId: number, newStatus: PermutaStatus): Promise<void>
  async homologate(permutaId: number, escalanteId: number): Promise<void>
  async filterPermutas(filters: PermutaFilters): Promise<Permuta[]>
}
```

#### 4. CalendarService

**Responsibilities:**
- Calculate ala rotation for any date
- Manage month lock/unlock status
- Validate date availability for permutas
- Handle reference date and cycle pattern

**Key Methods:**
```typescript
class CalendarService {
  calculateAlaForDate(date: Date): number
  getMonthStatus(year: number, month: number): 'open' | 'locked'
  setMonthStatus(year: number, month: number, status: string, escalanteId: number): Promise<void>
  isDateAvailableForUser(date: Date, userId: number): boolean
  getServiceDatesForUser(userId: number, startDate: Date, endDate: Date): Date[]
  
  // Expediente-specific methods
  getExpedienteConfig(): Promise<ExpedienteConfig>
  updateExpedienteConfig(config: ExpedienteConfig): Promise<void>
  isExpedienteWorkday(date: Date): boolean
  getExpedienteServicesForUser(userId: number, year: number, month: number): Promise<Date[]>
  scheduleExpedienteService(userId: number, date: Date): Promise<void>
  getAvailableExpedienteServiceDates(year: number, month: number): Date[]
}
```

#### 5. DocumentService

**Responsibilities:**
- Generate PDF documents for permutas
- Validate uploaded signed documents
- Store document metadata
- Handle file uploads

**Key Methods:**
```typescript
class DocumentService {
  async generatePermutaPDF(permutaId: number): Promise<Buffer>
  async validateSignedDocument(file: File): Promise<boolean>
  async storeDocument(permutaId: number, file: File, userId: number): Promise<string>
  async getDocumentUrl(permutaId: number): Promise<string | null>
}
```

#### 6. AuditService

**Responsibilities:**
- Log all critical actions
- Store audit trails with full context
- Query audit logs with filters
- Ensure immutability of audit records

**Key Methods:**
```typescript
class AuditService {
  async logAction(action: AuditAction): Promise<void>
  async logLogin(userId: number, ipAddress: string, success: boolean): Promise<void>
  async logPermutaAction(permutaId: number, userId: number, action: string): Promise<void>
  async logRoleChange(targetUserId: number, adminId: number, oldRole: string, newRole: string): Promise<void>
  async queryLogs(filters: AuditFilters): Promise<AuditLog[]>
}
```

#### 7. NotificationService

**Responsibilities:**
- Create notifications for users
- Mark notifications as read
- Display notification badges
- Send notifications for key events

**Key Methods:**
```typescript
class NotificationService {
  async createNotification(userId: number, message: string, type: NotificationType): Promise<void>
  async getUnreadNotifications(userId: number): Promise<Notification[]>
  async markAsRead(notificationId: number): Promise<void>
  async notifySubstituteAssignment(permutaId: number, userId: number): Promise<void>
  async notifyHomologation(permutaId: number): Promise<void>
}
```

## Data Models

### Database Schema

#### users Table
```sql
CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  rg VARCHAR(20) UNIQUE NOT NULL,
  cpf_encrypted VARCHAR(255) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  name VARCHAR(255) NOT NULL,
  matricula VARCHAR(50) UNIQUE NOT NULL,
  role VARCHAR(20) NOT NULL CHECK (role IN ('superadmin', 'admin', 'user')),
  ala VARCHAR(20) NOT NULL CHECK (ala IN ('1', '2', '3', '4', 'expediente')),
  is_first_login BOOLEAN DEFAULT TRUE,
  is_locked BOOLEAN DEFAULT FALSE,
  locked_until TIMESTAMP,
  failed_login_attempts INTEGER DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_users_rg ON users(rg);
CREATE INDEX idx_users_role ON users(role);
CREATE INDEX idx_users_ala ON users(ala);
```

#### expediente_config Table
```sql
CREATE TABLE expediente_config (
  id SERIAL PRIMARY KEY,
  weekdays_per_week INTEGER NOT NULL CHECK (weekdays_per_week IN (3, 4)),
  services_per_month INTEGER NOT NULL CHECK (services_per_month IN (1, 2)),
  active_weekdays INTEGER[] NOT NULL, -- Array of weekday numbers (1=Monday, 5=Friday)
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Default configuration: 4 weekdays (Mon-Thu), 1 service per month
INSERT INTO expediente_config (weekdays_per_week, services_per_month, active_weekdays)
VALUES (4, 1, ARRAY[1, 2, 3, 4]);
```

#### expediente_services Table
```sql
CREATE TABLE expediente_services (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  service_date DATE NOT NULL,
  year INTEGER NOT NULL,
  month INTEGER NOT NULL,
  is_completed BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(user_id, year, month, service_date)
);

CREATE INDEX idx_expediente_services_user ON expediente_services(user_id);
CREATE INDEX idx_expediente_services_date ON expediente_services(service_date);
CREATE INDEX idx_expediente_services_year_month ON expediente_services(year, month);
```

#### permutas Table
```sql
CREATE TABLE permutas (
  id SERIAL PRIMARY KEY,
  requester_id INTEGER NOT NULL REFERENCES users(id),
  substitute_id INTEGER REFERENCES users(id),
  date_out DATE NOT NULL,
  date_in DATE NOT NULL,
  permuta_type VARCHAR(20) NOT NULL DEFAULT 'servico_24h' CHECK (permuta_type IN ('servico_24h', 'expediente')),
  status VARCHAR(50) NOT NULL CHECK (status IN (
    'Pendente de Substituto',
    'Aguardando Assinatura Solicitante',
    'Aguardando Assinatura Substituto',
    'Aguardando Homologação',
    'Homologado',
    'Cancelado'
  )),
  document_url VARCHAR(500),
  homologated_by INTEGER REFERENCES users(id),
  homologated_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_permutas_requester ON permutas(requester_id);
CREATE INDEX idx_permutas_substitute ON permutas(substitute_id);
CREATE INDEX idx_permutas_status ON permutas(status);
CREATE INDEX idx_permutas_type ON permutas(permuta_type);
CREATE INDEX idx_permutas_dates ON permutas(date_out, date_in);
```

#### permuta_history Table
```sql
CREATE TABLE permuta_history (
  id SERIAL PRIMARY KEY,
  permuta_id INTEGER NOT NULL REFERENCES permutas(id) ON DELETE CASCADE,
  actor_id INTEGER NOT NULL REFERENCES users(id),
  action VARCHAR(255) NOT NULL,
  description TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_permuta_history_permuta ON permuta_history(permuta_id);
CREATE INDEX idx_permuta_history_created ON permuta_history(created_at DESC);
```

#### sessions Table
```sql
CREATE TABLE sessions (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token VARCHAR(500) UNIQUE NOT NULL,
  ip_address VARCHAR(45),
  user_agent TEXT,
  expires_at TIMESTAMP NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_sessions_token ON sessions(token);
CREATE INDEX idx_sessions_user ON sessions(user_id);
CREATE INDEX idx_sessions_expires ON sessions(expires_at);
```

#### audit_logs Table
```sql
CREATE TABLE audit_logs (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id),
  action_type VARCHAR(50) NOT NULL,
  entity_type VARCHAR(50),
  entity_id INTEGER,
  description TEXT NOT NULL,
  ip_address VARCHAR(45),
  metadata JSONB,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_audit_logs_user ON audit_logs(user_id);
CREATE INDEX idx_audit_logs_action ON audit_logs(action_type);
CREATE INDEX idx_audit_logs_created ON audit_logs(created_at DESC);
CREATE INDEX idx_audit_logs_entity ON audit_logs(entity_type, entity_id);
```

#### month_status Table
```sql
CREATE TABLE month_status (
  id SERIAL PRIMARY KEY,
  year INTEGER NOT NULL,
  month INTEGER NOT NULL CHECK (month BETWEEN 1 AND 12),
  status VARCHAR(20) NOT NULL CHECK (status IN ('open', 'locked')),
  locked_by INTEGER REFERENCES users(id),
  locked_at TIMESTAMP,
  UNIQUE(year, month)
);

CREATE INDEX idx_month_status_year_month ON month_status(year, month);
```

#### notifications Table
```sql
CREATE TABLE notifications (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  message TEXT NOT NULL,
  type VARCHAR(50) NOT NULL,
  is_read BOOLEAN DEFAULT FALSE,
  related_permuta_id INTEGER REFERENCES permutas(id),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_notifications_user ON notifications(user_id);
CREATE INDEX idx_notifications_read ON notifications(is_read);
CREATE INDEX idx_notifications_created ON notifications(created_at DESC);
```

### TypeScript Interfaces

```typescript
interface User {
  id: number;
  rg: string;
  name: string;
  matricula: string;
  role: 'superadmin' | 'admin' | 'user';
  ala: '1' | '2' | '3' | '4' | 'expediente';
  isFirstLogin: boolean;
  isLocked: boolean;
  lockedUntil?: Date;
  createdAt: Date;
  updatedAt: Date;
}

interface ExpedienteConfig {
  id: number;
  weekdaysPerWeek: 3 | 4;
  servicesPerMonth: 1 | 2;
  activeWeekdays: number[]; // 1=Monday, 2=Tuesday, etc.
  createdAt: Date;
  updatedAt: Date;
}

interface ExpedienteService {
  id: number;
  userId: number;
  serviceDate: Date;
  year: number;
  month: number;
  isCompleted: boolean;
  createdAt: Date;
}

interface Permuta {
  id: number;
  requesterId: number;
  requesterName: string;
  substituteId?: number;
  substituteName?: string;
  dateOut: Date;
  dateIn: Date;
  permutaType: 'servico_24h' | 'expediente';
  status: PermutaStatus;
  documentUrl?: string;
  homologatedBy?: number;
  homologatedAt?: Date;
  history: PermutaHistoryEntry[];
  createdAt: Date;
  updatedAt: Date;
}

type PermutaStatus = 
  | 'Pendente de Substituto'
  | 'Aguardando Assinatura Solicitante'
  | 'Aguardando Assinatura Substituto'
  | 'Aguardando Homologação'
  | 'Homologado'
  | 'Cancelado';

interface PermutaHistoryEntry {
  id: number;
  permutaId: number;
  actorId: number;
  actorName: string;
  action: string;
  description?: string;
  createdAt: Date;
}

interface AuditLog {
  id: number;
  userId?: number;
  userName?: string;
  actionType: string;
  entityType?: string;
  entityId?: number;
  description: string;
  ipAddress?: string;
  metadata?: Record<string, any>;
  createdAt: Date;
}

interface Notification {
  id: number;
  userId: number;
  message: string;
  type: NotificationType;
  isRead: boolean;
  relatedPermutaId?: number;
  createdAt: Date;
}

type NotificationType = 
  | 'permuta_created'
  | 'substitute_assigned'
  | 'signature_required'
  | 'homologated'
  | 'role_changed';
```


## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system-essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Valid credentials grant access
*For any* user with valid RG and CPF credentials in the database, authentication should succeed and grant access to the application.
**Validates: Requirements 1.1**

### Property 2: Invalid credentials deny access
*For any* authentication attempt with invalid RG or CPF, the system should reject access and display an error message.
**Validates: Requirements 1.2**

### Property 3: Session token expiration enforces logout
*For any* expired session token, attempting to access protected resources should fail and redirect to login.
**Validates: Requirements 1.5**

### Property 4: Password validation enforces strength rules
*For any* password change attempt, passwords not meeting the 8+ character and alphanumeric requirements should be rejected.
**Validates: Requirements 2.2**

### Property 5: Password hashing prevents plaintext storage
*For any* password stored in the database, the stored value should be a hash, not the plaintext password.
**Validates: Requirements 2.3**

### Property 6: Password change invalidates sessions
*For any* password change, all existing session tokens for that user should become invalid.
**Validates: Requirements 2.5**

### Property 7: Super admin RG grants full privileges
*For any* login with RG 54444, the system should assign superadmin role with unrestricted access.
**Validates: Requirements 3.1, 3.4**

### Property 8: Escalante RG grants admin role
*For any* user with an escalante-designated RG, login should automatically assign the admin role.
**Validates: Requirements 4.1**

### Property 9: Escalantes see all alas
*For any* escalante viewing the calendar, all four alas should be visible without filtering.
**Validates: Requirements 4.2**

### Property 10: Non-escalantes see only their ala
*For any* non-escalante user viewing the calendar, only dates belonging to their assigned ala should be highlighted.
**Validates: Requirements 4.4**

### Property 11: Role promotion grants privileges immediately
*For any* user promoted to escalante, subsequent requests should reflect admin privileges without requiring re-login.
**Validates: Requirements 5.2**

### Property 12: Role changes are audited
*For any* role change operation, an audit log entry should be created containing the admin identifier, target user, and timestamp.
**Validates: Requirements 5.4**

### Property 13: Permuta creation validates ala ownership
*For any* permuta creation attempt, if the selected date does not belong to the user's ala, the request should be rejected.
**Validates: Requirements 6.2**

### Property 14: Permuta with substitute has correct initial status
*For any* permuta created with a defined substitute, the initial status should be "Aguardando Assinatura Solicitante".
**Validates: Requirements 6.3**

### Property 15: Permuta without substitute is marked pending
*For any* permuta created without a substitute, the initial status should be "Pendente de Substituto".
**Validates: Requirements 6.4**

### Property 16: Unique IDs for all permutas
*For any* two permutas created in the system, their IDs should be different.
**Validates: Requirements 6.5**

### Property 17: Quadro geral shows only pending permutas
*For any* user accessing the quadro geral, only permutas with status "Pendente de Substituto" should be displayed.
**Validates: Requirements 7.1**

### Property 18: Volunteering updates substitute field
*For any* volunteer action on a pending permuta, the substitute field should be updated with the volunteer's name.
**Validates: Requirements 7.2**

### Property 19: Substitute assignment changes status
*For any* permuta where a substitute is assigned, the status should transition to "Aguardando Assinatura Substituto".
**Validates: Requirements 7.3**

### Property 20: Permutas with substitutes reject volunteers
*For any* permuta that already has a substitute assigned, volunteer attempts by other users should be rejected.
**Validates: Requirements 7.4**

### Property 21: Volunteer actions are recorded in history
*For any* volunteer action, a history entry should be created with the volunteer's name and timestamp.
**Validates: Requirements 7.5**

### Property 22: PDF generation includes all required fields
*For any* permuta PDF generation, the document should contain requester name, substitute name, dates, and request ID.
**Validates: Requirements 8.2**

### Property 23: File upload validates format
*For any* document upload, files that are not PDF or P7S format should be rejected.
**Validates: Requirements 8.3**

### Property 24: Document upload advances workflow
*For any* signed document upload, the permuta status should progress to the next stage in the workflow.
**Validates: Requirements 8.4**

### Property 25: Homologation changes status to Homologado
*For any* homologation action by an escalante, the permuta status should change to "Homologado".
**Validates: Requirements 9.2**

### Property 26: Homologation records escalante identifier
*For any* homologated permuta, the database should store which escalante performed the homologation and when.
**Validates: Requirements 9.3**

### Property 27: Homologation triggers notifications
*For any* homologation, both the requester and substitute should receive notifications.
**Validates: Requirements 9.5**

### Property 28: Locked months prevent non-admin permuta creation
*For any* month with locked status, non-admin users should be unable to create permutas for dates in that month.
**Validates: Requirements 10.2**

### Property 29: Unlocked months allow permuta creation
*For any* month with open status, all users should be able to create permutas for dates in that month (subject to ala validation).
**Validates: Requirements 10.3**

### Property 30: Month status changes are audited
*For any* month lock/unlock action, an audit log entry should be created with the escalante identifier.
**Validates: Requirements 10.4**

### Property 31: Date filter shows only matching permutas
*For any* date filter applied, only permutas with dateOut or dateIn matching that date should be displayed.
**Validates: Requirements 11.1**

### Property 32: Month filter includes all dates in range
*For any* month filter applied, all permutas with dates falling within that month should be displayed.
**Validates: Requirements 11.2**

### Property 33: "Minhas Permutas" filters by involvement
*For any* user selecting "Minhas Permutas", only permutas where they are requester or substitute should appear.
**Validates: Requirements 11.3**

### Property 34: Login/logout events are audited
*For any* login or logout action, an audit log entry should be created with user ID, timestamp, and IP address.
**Validates: Requirements 12.1**

### Property 35: Permuta actions are audited
*For any* permuta creation, modification, or homologation, an audit log entry should be created with full details.
**Validates: Requirements 12.2**

### Property 36: Audit logs are chronologically ordered
*For any* audit log query, results should be returned in chronological order.
**Validates: Requirements 12.5**

### Property 37: Permuta history is complete
*For any* permuta, viewing its history should display all actions that have occurred on it.
**Validates: Requirements 13.1**

### Property 38: History entries contain required fields
*For any* history entry, it should include actor name, action description, and timestamp.
**Validates: Requirements 13.2**

### Property 39: Status changes auto-create history entries
*For any* permuta status change, a history entry should be automatically created.
**Validates: Requirements 13.3**

### Property 40: Ala calculation is deterministic
*For any* date, calculating the ala on duty should always return the same result based on the reference date and 4-day cycle.
**Validates: Requirements 15.1, 15.2**

### Property 41: User calendar shows only their ala
*For any* non-escalante user, the calendar should highlight only dates where their ala is on duty.
**Validates: Requirements 15.3**

### Property 42: Escalante calendar shows all alas
*For any* escalante, the calendar should display all four alas for all dates.
**Validates: Requirements 15.4**

### Property 43: Actionable permutas display indicators
*For any* permuta requiring user action, a visual indicator should be displayed on the relevant UI element.
**Validates: Requirements 16.1**

### Property 44: Substitute assignment creates notification
*For any* user assigned as substitute, a notification should be created.
**Validates: Requirements 16.2**

### Property 45: Homologation creates notifications for both parties
*For any* homologation, exactly two notifications should be created (one for requester, one for substitute).
**Validates: Requirements 16.3**

### Property 46: Input validation rejects invalid data
*For any* user input, data not matching expected types, formats, or ranges should be rejected before processing.
**Validates: Requirements 18.1**

### Property 47: SQL queries use parameterization
*For any* database query constructed from user input, parameterized queries should be used to prevent SQL injection.
**Validates: Requirements 18.2**

### Property 48: File uploads validate type and size
*For any* file upload, files exceeding size limits or with invalid types should be rejected.
**Validates: Requirements 18.3**

### Property 49: API requests validate authentication
*For any* API request to protected endpoints, invalid or missing authentication tokens should result in rejection.
**Validates: Requirements 18.4**

### Property 50: Validation errors don't expose sensitive data
*For any* validation failure, error messages should not contain sensitive system information like database structure or internal paths.
**Validates: Requirements 18.5**

### Property 51: Passwords are hashed with bcrypt
*For any* password stored in the database, it should be hashed using bcrypt or argon2 with appropriate salt rounds.
**Validates: Requirements 19.1**

### Property 52: Session tokens are cryptographically secure
*For any* session token generated, it should use cryptographically secure random values with sufficient entropy.
**Validates: Requirements 19.3**

### Property 53: Personal data access is audited
*For any* access to personal data fields (CPF, etc.), an audit log entry should be created.
**Validates: Requirements 19.4**

### Property 54: Sensitive fields are encrypted at rest
*For any* sensitive data field (CPF, personal information) stored in the database, the value should be encrypted.
**Validates: Requirements 20.5**

### Property 55: Expediente users have two work types recognized
*For any* user assigned to Ala Expediente, the system should recognize both expediente (weekday) and serviço 24h (monthly duty) work types.
**Validates: Requirements 19.1**

### Property 56: Expediente calendar shows both work types
*For any* Expediente user viewing the calendar, both expediente days and scheduled 24h service dates should be displayed.
**Validates: Requirements 19.2**

### Property 57: Expediente permutas specify type
*For any* permuta created by an Expediente user, the permuta type (expediente or servico_24h) should be explicitly set.
**Validates: Requirements 19.3**

### Property 58: Expediente config validates weekday count
*For any* Expediente configuration, weekdays per week should be either 3 or 4.
**Validates: Requirements 19.4**

### Property 59: Expediente config validates service count
*For any* Expediente configuration, services per month should be either 1 or 2.
**Validates: Requirements 19.5**


## Error Handling

### Error Categories

**1. Authentication Errors**
- Invalid credentials (401 Unauthorized)
- Account locked (403 Forbidden)
- Session expired (401 Unauthorized)
- Insufficient permissions (403 Forbidden)

**2. Validation Errors**
- Invalid input format (400 Bad Request)
- Missing required fields (400 Bad Request)
- Business rule violations (422 Unprocessable Entity)

**3. Resource Errors**
- Resource not found (404 Not Found)
- Resource conflict (409 Conflict)
- Resource already exists (409 Conflict)

**4. Server Errors**
- Database connection failures (503 Service Unavailable)
- Internal server errors (500 Internal Server Error)
- External service failures (502 Bad Gateway)

### Error Response Format

All API errors should follow a consistent format:

```typescript
interface ErrorResponse {
  error: {
    code: string;
    message: string;
    details?: Record<string, any>;
    timestamp: string;
    requestId: string;
  };
}
```

Example:
```json
{
  "error": {
    "code": "INVALID_CREDENTIALS",
    "message": "RG ou senha incorretos",
    "timestamp": "2025-11-28T10:30:00Z",
    "requestId": "req_abc123"
  }
}
```

### Error Handling Strategy

**Frontend:**
- Display user-friendly error messages
- Log detailed errors to console in development
- Retry failed requests with exponential backoff
- Provide fallback UI for critical failures
- Clear error states on user action

**Backend:**
- Catch all exceptions at route level
- Log errors with full context (user, action, stack trace)
- Never expose internal details to clients
- Use error codes for programmatic handling
- Implement circuit breakers for external services

### Specific Error Scenarios

**Account Lockout:**
```typescript
if (user.failedLoginAttempts >= 3) {
  await authService.lockAccount(user.id, 15 * 60 * 1000); // 15 minutes
  throw new AccountLockedError('Conta bloqueada por 15 minutos devido a múltiplas tentativas falhas');
}
```

**Permuta Validation:**
```typescript
const userAla = user.ala;
const dateAla = calendarService.calculateAlaForDate(permutaDate);
if (userAla !== dateAla) {
  throw new ValidationError('A data selecionada não pertence à sua ala');
}
```

**Month Lock Enforcement:**
```typescript
const monthStatus = await calendarService.getMonthStatus(year, month);
if (monthStatus === 'locked' && user.role !== 'admin' && user.role !== 'superadmin') {
  throw new ForbiddenError('Mês bloqueado pelo escalante');
}
```

## Testing Strategy

### Unit Testing

**Framework:** Jest with TypeScript support

**Coverage Goals:**
- Services: 90%+ coverage
- Utilities: 95%+ coverage
- Validators: 100% coverage

**Key Unit Tests:**
- Authentication logic (password hashing, token generation)
- Ala calculation algorithm
- Permission checking functions
- Input validation functions
- Date manipulation utilities

**Example Unit Test:**
```typescript
describe('CalendarService', () => {
  describe('calculateAlaForDate', () => {
    it('should calculate correct ala for reference date', () => {
      const refDate = new Date(2025, 10, 28); // Nov 28, 2025
      const ala = calendarService.calculateAlaForDate(refDate);
      expect(ala).toBe(4);
    });

    it('should handle dates before reference date', () => {
      const pastDate = new Date(2025, 10, 24); // 4 days before
      const ala = calendarService.calculateAlaForDate(pastDate);
      expect(ala).toBe(4); // Full cycle back
    });
  });
});
```

### Property-Based Testing

**Framework:** fast-check (JavaScript/TypeScript property-based testing library)

**Configuration:** Each property test should run a minimum of 100 iterations to ensure thorough coverage of the input space.

**Test Tagging:** Each property-based test MUST be tagged with a comment explicitly referencing the correctness property from the design document using this format: `// Feature: sgp-bombeiros-auth-system, Property X: [property text]`

**Key Property Tests:**

1. **Authentication Properties:**
```typescript
// Feature: sgp-bombeiros-auth-system, Property 1: Valid credentials grant access
test('valid credentials always grant access', async () => {
  await fc.assert(
    fc.asyncProperty(
      fc.record({
        rg: fc.string({ minLength: 5, maxLength: 7 }),
        password: fc.string({ minLength: 4 })
      }),
      async (credentials) => {
        // Create user with these credentials
        const user = await createTestUser(credentials);
        
        // Attempt authentication
        const result = await authService.authenticate(credentials.rg, credentials.password);
        
        // Should succeed
        expect(result.success).toBe(true);
        expect(result.user).toBeDefined();
      }
    ),
    { numRuns: 100 }
  );
});

// Feature: sgp-bombeiros-auth-system, Property 2: Invalid credentials deny access
test('invalid credentials always deny access', async () => {
  await fc.assert(
    fc.asyncProperty(
      fc.record({
        rg: fc.string({ minLength: 5, maxLength: 7 }),
        wrongPassword: fc.string({ minLength: 4 })
      }),
      async ({ rg, wrongPassword }) => {
        // Create user with known password
        const user = await createTestUser({ rg, password: 'correct123' });
        
        // Attempt with wrong password
        const result = await authService.authenticate(rg, wrongPassword);
        
        // Should fail
        expect(result.success).toBe(false);
      }
    ),
    { numRuns: 100 }
  );
});
```

2. **Permuta Workflow Properties:**
```typescript
// Feature: sgp-bombeiros-auth-system, Property 14: Permuta with substitute has correct initial status
test('permutas with substitutes start with correct status', async () => {
  await fc.assert(
    fc.asyncProperty(
      fc.record({
        requesterId: fc.integer({ min: 1, max: 1000 }),
        substituteId: fc.integer({ min: 1, max: 1000 }),
        dateOut: fc.date({ min: new Date(2025, 0, 1), max: new Date(2026, 11, 31) })
      }),
      async (data) => {
        const permuta = await permutaService.createPermuta({
          ...data,
          dateIn: new Date(data.dateOut.getTime() + 2 * 24 * 60 * 60 * 1000)
        });
        
        expect(permuta.status).toBe('Aguardando Assinatura Solicitante');
      }
    ),
    { numRuns: 100 }
  );
});

// Feature: sgp-bombeiros-auth-system, Property 16: Unique IDs for all permutas
test('all permutas have unique IDs', async () => {
  await fc.assert(
    fc.asyncProperty(
      fc.array(
        fc.record({
          requesterId: fc.integer({ min: 1, max: 100 }),
          dateOut: fc.date({ min: new Date(2025, 0, 1), max: new Date(2026, 11, 31) })
        }),
        { minLength: 2, maxLength: 50 }
      ),
      async (permutaDataArray) => {
        const permutas = await Promise.all(
          permutaDataArray.map(data => permutaService.createPermuta({
            ...data,
            dateIn: new Date(data.dateOut.getTime() + 2 * 24 * 60 * 60 * 1000)
          }))
        );
        
        const ids = permutas.map(p => p.id);
        const uniqueIds = new Set(ids);
        
        expect(uniqueIds.size).toBe(ids.length);
      }
    ),
    { numRuns: 100 }
  );
});
```

3. **Calendar and Ala Properties:**
```typescript
// Feature: sgp-bombeiros-auth-system, Property 40: Ala calculation is deterministic
test('ala calculation is deterministic', async () => {
  await fc.assert(
    fc.property(
      fc.date({ min: new Date(2020, 0, 1), max: new Date(2030, 11, 31) }),
      (date) => {
        const ala1 = calendarService.calculateAlaForDate(date);
        const ala2 = calendarService.calculateAlaForDate(date);
        
        expect(ala1).toBe(ala2);
        expect(ala1).toBeGreaterThanOrEqual(1);
        expect(ala1).toBeLessThanOrEqual(4);
      }
    ),
    { numRuns: 100 }
  );
});

// Feature: sgp-bombeiros-auth-system, Property 13: Permuta creation validates ala ownership
test('permuta creation rejects dates from wrong ala', async () => {
  await fc.assert(
    fc.asyncProperty(
      fc.record({
        userAla: fc.integer({ min: 1, max: 4 }),
        date: fc.date({ min: new Date(2025, 0, 1), max: new Date(2026, 11, 31) })
      }),
      async ({ userAla, date }) => {
        const dateAla = calendarService.calculateAlaForDate(date);
        const user = await createTestUser({ ala: userAla });
        
        if (userAla !== dateAla) {
          await expect(
            permutaService.createPermuta({
              requesterId: user.id,
              dateOut: date,
              dateIn: new Date(date.getTime() + 2 * 24 * 60 * 60 * 1000)
            })
          ).rejects.toThrow('não pertence à sua ala');
        }
      }
    ),
    { numRuns: 100 }
  );
});
```

4. **Security Properties:**
```typescript
// Feature: sgp-bombeiros-auth-system, Property 5: Password hashing prevents plaintext storage
test('passwords are never stored in plaintext', async () => {
  await fc.assert(
    fc.asyncProperty(
      fc.record({
        rg: fc.string({ minLength: 5, maxLength: 7 }),
        password: fc.string({ minLength: 8, maxLength: 50 })
      }),
      async ({ rg, password }) => {
        const user = await userService.createUser({ rg, password, /* other fields */ });
        const storedUser = await userService.getUserByRG(rg);
        
        expect(storedUser.passwordHash).not.toBe(password);
        expect(storedUser.passwordHash).toMatch(/^\$2[aby]\$/); // bcrypt format
      }
    ),
    { numRuns: 100 }
  );
});

// Feature: sgp-bombeiros-auth-system, Property 47: SQL queries use parameterization
test('user queries are parameterized', async () => {
  await fc.assert(
    fc.asyncProperty(
      fc.string({ minLength: 1, maxLength: 100 }),
      async (maliciousInput) => {
        // Attempt SQL injection
        const result = await userService.getUserByRG(maliciousInput + "'; DROP TABLE users; --");
        
        // Should safely return null or user, never execute injection
        expect(result).toBeOneOf([null, expect.any(Object)]);
        
        // Verify users table still exists
        const usersExist = await db.query('SELECT COUNT(*) FROM users');
        expect(usersExist).toBeDefined();
      }
    ),
    { numRuns: 100 }
  );
});
```

5. **Audit and History Properties:**
```typescript
// Feature: sgp-bombeiros-auth-system, Property 35: Permuta actions are audited
test('all permuta actions create audit logs', async () => {
  await fc.assert(
    fc.asyncProperty(
      fc.record({
        requesterId: fc.integer({ min: 1, max: 100 }),
        dateOut: fc.date({ min: new Date(2025, 0, 1), max: new Date(2026, 11, 31) })
      }),
      async (data) => {
        const beforeCount = await auditService.getLogCount();
        
        await permutaService.createPermuta({
          ...data,
          dateIn: new Date(data.dateOut.getTime() + 2 * 24 * 60 * 60 * 1000)
        });
        
        const afterCount = await auditService.getLogCount();
        expect(afterCount).toBeGreaterThan(beforeCount);
      }
    ),
    { numRuns: 100 }
  );
});

// Feature: sgp-bombeiros-auth-system, Property 39: Status changes auto-create history entries
test('status changes always create history entries', async () => {
  await fc.assert(
    fc.asyncProperty(
      fc.constantFrom(
        'Pendente de Substituto',
        'Aguardando Assinatura Solicitante',
        'Aguardando Assinatura Substituto',
        'Aguardando Homologação',
        'Homologado'
      ),
      async (newStatus) => {
        const permuta = await createTestPermuta();
        const beforeHistory = await permutaService.getHistory(permuta.id);
        
        await permutaService.updateStatus(permuta.id, newStatus);
        
        const afterHistory = await permutaService.getHistory(permuta.id);
        expect(afterHistory.length).toBe(beforeHistory.length + 1);
        expect(afterHistory[0].action).toContain(newStatus);
      }
    ),
    { numRuns: 100 }
  );
});
```

### Integration Testing

**Framework:** Supertest for API testing

**Key Integration Tests:**
- Complete permuta workflow (creation → signing → homologation)
- Authentication flow (login → session → logout)
- Role-based access control across endpoints
- Month locking and its effects on permuta creation
- Notification delivery on key events

**Example Integration Test:**
```typescript
describe('Permuta Workflow Integration', () => {
  it('should complete full permuta lifecycle', async () => {
    // 1. User creates permuta
    const createResponse = await request(app)
      .post('/api/permutas')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        dateOut: '2025-12-15',
        dateIn: '2025-12-17',
        substituteId: substituteUser.id
      });
    
    expect(createResponse.status).toBe(201);
    const permutaId = createResponse.body.id;
    
    // 2. Requester signs
    await request(app)
      .post(`/api/permutas/${permutaId}/sign`)
      .set('Authorization', `Bearer ${userToken}`)
      .attach('document', 'test-signed.pdf');
    
    // 3. Substitute signs
    await request(app)
      .post(`/api/permutas/${permutaId}/sign`)
      .set('Authorization', `Bearer ${substituteToken}`)
      .attach('document', 'test-signed.pdf');
    
    // 4. Escalante homologates
    const homologateResponse = await request(app)
      .post(`/api/permutas/${permutaId}/homologate`)
      .set('Authorization', `Bearer ${escalanteToken}`);
    
    expect(homologateResponse.status).toBe(200);
    expect(homologateResponse.body.status).toBe('Homologado');
  });
});
```

### End-to-End Testing

**Framework:** Playwright for browser automation

**Key E2E Tests:**
- User login and navigation
- Creating a permuta through the UI
- Volunteering for pending permutas
- Admin managing user roles
- Mobile responsive behavior

### Test Data Management

**Strategy:**
- Use factories for generating test data
- Seed database with consistent test users
- Clean up after each test
- Use transactions for test isolation

**Example Factory:**
```typescript
const userFactory = {
  build: (overrides = {}) => ({
    rg: faker.string.numeric(5),
    cpf: faker.string.numeric(11),
    name: faker.person.fullName(),
    matricula: faker.string.numeric(6),
    role: 'user',
    ala: faker.number.int({ min: 1, max: 4 }),
    ...overrides
  }),
  
  create: async (overrides = {}) => {
    const userData = userFactory.build(overrides);
    return await userService.createUser(userData);
  }
};
```

## Security Considerations

### Authentication Security

1. **Password Storage:**
   - Use bcrypt with salt rounds of 12
   - Never log or transmit passwords in plaintext
   - Implement password strength requirements

2. **Session Management:**
   - Generate cryptographically secure tokens (32+ bytes)
   - Set 8-hour expiration on all sessions
   - Invalidate sessions on password change
   - Store sessions in database for revocation capability

3. **Account Protection:**
   - Lock accounts after 3 failed login attempts
   - Implement 15-minute lockout period
   - Log all authentication attempts
   - Rate limit login endpoints

### Data Protection

1. **Encryption:**
   - Encrypt CPF and sensitive personal data at rest
   - Use AES-256 for field-level encryption
   - Store encryption keys in environment variables
   - Rotate keys periodically

2. **HTTPS:**
   - Enforce HTTPS for all communications
   - Use TLS 1.3 or higher
   - Implement HSTS headers
   - Redirect HTTP to HTTPS

3. **Input Validation:**
   - Validate all inputs on both client and server
   - Use parameterized queries for all database operations
   - Sanitize file uploads
   - Implement file type and size restrictions

### Authorization

1. **Role-Based Access Control (RBAC):**
   - Verify user role on every protected endpoint
   - Implement middleware for permission checking
   - Separate superadmin, admin, and user capabilities
   - Log all authorization failures

2. **Resource Ownership:**
   - Verify user owns or is involved in requested permutas
   - Prevent users from accessing other alas' data
   - Allow escalantes to override restrictions

### API Security

1. **Rate Limiting:**
   - Implement per-IP rate limits
   - Stricter limits on authentication endpoints
   - Return 429 Too Many Requests when exceeded

2. **CORS:**
   - Configure allowed origins
   - Restrict to application domain
   - Include credentials in CORS policy

3. **Headers:**
   - Set security headers (X-Frame-Options, X-Content-Type-Options, etc.)
   - Implement CSP (Content Security Policy)
   - Remove server identification headers

### Audit and Monitoring

1. **Logging:**
   - Log all authentication events
   - Log all data modifications
   - Log all authorization failures
   - Include user context in all logs

2. **Monitoring:**
   - Monitor failed login attempts
   - Alert on suspicious patterns
   - Track API error rates
   - Monitor database performance

## Performance Considerations

### Database Optimization

1. **Indexing Strategy:**
   - Index all foreign keys
   - Index frequently queried fields (RG, status, dates)
   - Composite indexes for common query patterns
   - Regular index maintenance

2. **Query Optimization:**
   - Use EXPLAIN ANALYZE for slow queries
   - Implement pagination for large result sets
   - Use database views for complex joins
   - Cache frequently accessed data

3. **Connection Pooling:**
   - Configure appropriate pool size (10-20 connections)
   - Set connection timeout limits
   - Monitor pool utilization

### Caching Strategy

1. **Application-Level Caching:**
   - Cache user sessions in Redis
   - Cache month status for quick lookups
   - Cache ala calculations for common dates
   - Set appropriate TTLs (5-15 minutes)

2. **HTTP Caching:**
   - Set Cache-Control headers for static assets
   - Use ETags for conditional requests
   - Implement browser caching for public resources

### Frontend Performance

1. **Code Splitting:**
   - Lazy load admin components
   - Split by route
   - Reduce initial bundle size

2. **State Management:**
   - Use React Query for server state
   - Implement optimistic updates
   - Cache API responses

3. **Rendering Optimization:**
   - Memoize expensive calculations
   - Use React.memo for pure components
   - Virtualize long lists (calendar, permutas)

## Deployment Strategy

### Environment Configuration

**Development:**
- Local PostgreSQL database
- Hot module reloading
- Detailed error messages
- Debug logging enabled

**Staging:**
- Replica of production environment
- Anonymized production data
- Integration with test Gov.br assinador
- Performance monitoring

**Production:**
- High-availability PostgreSQL cluster
- Load balancer with multiple app instances
- Production Gov.br assinador integration
- Comprehensive monitoring and alerting

### CI/CD Pipeline

1. **Build Stage:**
   - Run linters (ESLint, Prettier)
   - Type checking (TypeScript)
   - Build frontend and backend
   - Run unit tests

2. **Test Stage:**
   - Run integration tests
   - Run property-based tests
   - Generate coverage reports
   - Fail if coverage < 80%

3. **Deploy Stage:**
   - Build Docker images
   - Push to container registry
   - Deploy to staging
   - Run smoke tests
   - Deploy to production (manual approval)

### Monitoring and Observability

1. **Application Monitoring:**
   - Error tracking (Sentry or similar)
   - Performance monitoring (APM)
   - User analytics
   - Custom business metrics

2. **Infrastructure Monitoring:**
   - Server health checks
   - Database performance
   - Disk and memory usage
   - Network latency

3. **Alerting:**
   - High error rates
   - Slow response times
   - Database connection issues
   - Failed authentication spikes

## Future Enhancements

### Phase 2 Features

1. **Mobile Application:**
   - Native iOS and Android apps
   - Push notifications
   - Offline support for viewing permutas

2. **Advanced Reporting:**
   - Permuta statistics dashboard
   - User activity reports
   - Ala workload analysis
   - Export to Excel/PDF

3. **Integration with CBMERJ Systems:**
   - Sync with official personnel database
   - Automatic ala assignment updates
   - Integration with payroll system

4. **Enhanced Notifications:**
   - Email notifications
   - SMS notifications for critical actions
   - Configurable notification preferences

5. **Permuta Templates:**
   - Save frequently used permuta patterns
   - Bulk permuta creation
   - Recurring permutas

### Scalability Considerations

1. **Microservices Migration:**
   - Separate auth service
   - Separate document service
   - Separate notification service
   - API gateway for routing

2. **Multi-Tenancy:**
   - Support multiple fire departments
   - Tenant isolation
   - Shared infrastructure

3. **Advanced Caching:**
   - CDN for static assets
   - Redis cluster for distributed caching
   - Cache invalidation strategies

## Conclusion

This design document provides a comprehensive blueprint for building a robust, secure, and scalable Sistema de Gestão de Permutas for the Corpo de Bombeiros Militar do Rio de Janeiro. The architecture emphasizes security, auditability, and user experience while maintaining flexibility for future enhancements.

Key design principles:
- **Security First:** Multiple layers of authentication, authorization, and data protection
- **Auditability:** Complete logging of all critical actions
- **Scalability:** Modular architecture ready for growth
- **Correctness:** 54 formal properties with property-based testing
- **User Experience:** Responsive design with clear workflows

The system is designed to handle the complete permuta lifecycle from creation through digital signature to homologation, with appropriate controls at each stage based on user roles and permissions.
