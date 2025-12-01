# Requirements Document

## Introduction

O Sistema de Gestão de Permutas (SGP) dos Bombeiros é uma aplicação web que permite aos militares gerenciar trocas de serviço (permutas) de forma digital, com autenticação baseada em credenciais oficiais (RG e CPF), fluxo de assinatura digital, e controles administrativos para escalantes. O sistema deve ser escalável, seguro e preparado para crescimento futuro com múltiplos perfis de usuário, auditoria completa e integração com sistemas governamentais.

## Glossary

- **SGP**: Sistema de Gestão de Permutas
- **Militar**: Membro do Corpo de Bombeiros Militar do Estado do Rio de Janeiro (CBMERJ)
- **Super Admin**: Criador do sistema com RG 54444, possui privilégios máximos incluindo gerenciamento de escalantes
- **Escalante**: Militar com permissões administrativas para gerenciar escalas e homologar permutas
- **Permuta**: Troca de serviço entre dois militares, onde um sai do serviço e outro entra em seu lugar
- **Solicitante**: Militar que inicia uma permuta (quem sai do serviço)
- **Substituto**: Militar que assume o serviço do solicitante (quem entra no serviço)
- **Ala**: Grupo de serviço em sistema de rodízio (Ala 1, 2, 3, 4 ou Expediente)
- **Ala Expediente**: Grupo especial que trabalha em dias úteis (3-4x por semana) e realiza serviços de 24h mensais (1-2 por mês)
- **Homologação**: Aprovação final de uma permuta pelo escalante
- **RG**: Registro Geral - documento de identificação usado como login
- **CPF**: Cadastro de Pessoa Física - usado como senha inicial
- **Matrícula**: Número funcional único do militar no CBMERJ
- **Sistema**: O SGP Bombeiros como um todo
- **Usuário**: Qualquer militar autenticado no sistema
- **Sessão**: Período de tempo em que um usuário permanece autenticado
- **Auditoria**: Registro histórico de todas as ações realizadas no sistema

## Requirements

### Requirement 1

**User Story:** Como um militar, eu quero fazer login usando meu RG e CPF, para que eu possa acessar o sistema de forma segura com minhas credenciais oficiais.

#### Acceptance Criteria

1. WHEN a user enters a valid RG and CPF THEN the system SHALL authenticate the user and grant access to the application
2. WHEN a user enters an invalid RG or CPF THEN the system SHALL display an error message and prevent access
3. WHEN authentication fails three consecutive times THEN the system SHALL temporarily lock the account for 15 minutes
4. WHEN a user successfully authenticates THEN the system SHALL create a session token with 8-hour expiration
5. WHEN a session token expires THEN the system SHALL automatically log out the user and redirect to the login screen

### Requirement 2

**User Story:** Como um militar, eu quero alterar minha senha padrão (CPF) para uma senha personalizada, para que eu possa aumentar a segurança da minha conta.

#### Acceptance Criteria

1. WHEN a user logs in with the default CPF password for the first time THEN the system SHALL prompt the user to change their password
2. WHEN a user creates a new password THEN the system SHALL validate that it contains at least 8 characters with letters and numbers
3. WHEN a user successfully changes their password THEN the system SHALL hash and store the new password securely
4. WHEN a user forgets their password THEN the system SHALL provide a recovery mechanism requiring RG, CPF, and matricula verification
5. WHEN a password is changed THEN the system SHALL invalidate all existing sessions and require re-authentication

### Requirement 3

**User Story:** Como o criador do sistema (super admin), eu quero ter uma conta especial com RG 54444 e senha 0000, para que eu possa acessar todas as funcionalidades administrativas e gerenciar o sistema completo.

#### Acceptance Criteria

1. WHEN a user logs in with RG 54444 and password 0000 THEN the system SHALL authenticate as super admin with full privileges
2. WHEN the super admin accesses the system THEN the system SHALL grant access to all administrative functions including user management
3. WHEN the super admin views any data THEN the system SHALL display all information without restrictions
4. WHEN the super admin is identified THEN the system SHALL assign both admin and superadmin roles
5. WHEN the super admin account is used THEN the system SHALL log all actions with special superadmin identifier for audit purposes

### Requirement 4

**User Story:** Como um escalante, eu quero que o sistema reconheça automaticamente meu perfil administrativo baseado no meu RG, para que eu tenha acesso às funcionalidades de gestão sem configuração manual.

#### Acceptance Criteria

1. WHEN a user with an escalante-designated RG logs in THEN the system SHALL assign the admin role automatically
2. WHEN an escalante views the calendar THEN the system SHALL display all alas and all military personnel schedules
3. WHEN an escalante accesses the permutas list THEN the system SHALL show all requests regardless of ala
4. WHEN a non-escalante user logs in THEN the system SHALL assign the user role and restrict visibility to their own ala
5. WHERE multiple escalantes exist THEN the system SHALL grant admin privileges to all designated RGs equally

### Requirement 5

**User Story:** Como um super admin, eu quero gerenciar quais RGs têm privilégios de escalante, para que eu possa adicionar ou remover escalantes conforme necessário.

#### Acceptance Criteria

1. WHEN a super admin accesses the user management interface THEN the system SHALL display a list of all registered users with their roles
2. WHEN a super admin promotes a user to escalante THEN the system SHALL update the user role and grant admin privileges immediately
3. WHEN a super admin demotes an escalante to regular user THEN the system SHALL revoke admin privileges and restrict access accordingly
4. WHEN role changes occur THEN the system SHALL log the change with timestamp, super admin identifier, and affected user
5. WHEN a user role is modified THEN the system SHALL notify the affected user via the system notification mechanism

### Requirement 6

**User Story:** Como um militar, eu quero criar uma solicitação de permuta selecionando uma data e um substituto, para que eu possa iniciar o processo de troca de serviço.

#### Acceptance Criteria

1. WHEN a user selects a date from the calendar THEN the system SHALL display a form to create a permuta request
2. WHEN creating a permuta THEN the system SHALL validate that the selected date belongs to the user's ala
3. WHEN a user submits a permuta with a defined substitute THEN the system SHALL create the request with status "Aguardando Assinatura Solicitante"
4. WHEN a user submits a permuta without a substitute THEN the system SHALL create the request with status "Pendente de Substituto"
5. WHEN a permuta is created THEN the system SHALL generate a unique request ID and store it in the database

### Requirement 7

**User Story:** Como um militar, eu quero visualizar permutas pendentes de substituto no quadro geral, para que eu possa me voluntariar para assumir trocas disponíveis.

#### Acceptance Criteria

1. WHEN a user accesses the quadro geral THEN the system SHALL display all permutas with status "Pendente de Substituto"
2. WHEN a user volunteers for a pending permuta THEN the system SHALL update the substitute field with the user's name
3. WHEN a substitute is assigned THEN the system SHALL change the status to "Aguardando Assinatura Substituto"
4. WHEN a permuta already has a substitute THEN the system SHALL prevent other users from volunteering
5. WHEN a user volunteers THEN the system SHALL record the action in the permuta history with timestamp

### Requirement 8

**User Story:** Como um militar envolvido em uma permuta, eu quero assinar digitalmente o documento usando o assinador Gov.br, para que a permuta tenha validade legal.

#### Acceptance Criteria

1. WHEN a user needs to sign a permuta THEN the system SHALL generate a PDF document with all permuta details
2. WHEN a user downloads the PDF THEN the system SHALL include requester, substitute, dates, and unique request ID
3. WHEN a user uploads a signed document THEN the system SHALL validate the file format as PDF or P7S
4. WHEN a signed document is uploaded THEN the system SHALL update the permuta status to the next workflow stage
5. WHEN both parties have signed THEN the system SHALL change status to "Aguardando Homologação"

### Requirement 9

**User Story:** Como um escalante, eu quero homologar permutas que foram assinadas por ambas as partes, para que elas sejam oficialmente aprovadas e registradas.

#### Acceptance Criteria

1. WHEN an escalante views permutas with status "Aguardando Homologação" THEN the system SHALL display a homologar action button
2. WHEN an escalante homologates a permuta THEN the system SHALL change the status to "Homologado"
3. WHEN a permuta is homologated THEN the system SHALL record the escalante identifier and timestamp
4. WHEN a permuta is homologated THEN the system SHALL update the calendar to reflect the service exchange
5. WHEN homologation occurs THEN the system SHALL notify both involved parties via system notifications

### Requirement 10

**User Story:** Como um escalante, eu quero bloquear ou liberar meses no calendário, para que eu possa controlar quando os militares podem criar novas permutas.

#### Acceptance Criteria

1. WHEN an escalante views a month in the calendar THEN the system SHALL display the current lock status
2. WHEN an escalante locks a month THEN the system SHALL prevent non-admin users from creating permutas for that month
3. WHEN an escalante unlocks a month THEN the system SHALL allow all users to create permutas for that month
4. WHEN a month status changes THEN the system SHALL log the action with escalante identifier and timestamp
5. WHILE a month is locked THEN the system SHALL still allow escalantes to view and manage existing permutas

### Requirement 11

**User Story:** Como um usuário do sistema, eu quero filtrar permutas por data, mês, ou escopo (minhas/todas), para que eu possa encontrar rapidamente as informações relevantes.

#### Acceptance Criteria

1. WHEN a user clicks on a calendar date THEN the system SHALL filter permutas to show only those involving that specific date
2. WHEN a user clicks on a month header THEN the system SHALL filter permutas to show all requests within that month
3. WHEN a user selects "Minhas Permutas" THEN the system SHALL display only permutas where the user is requester or substitute
4. WHEN a user selects "Quadro Geral" THEN the system SHALL display all permutas according to additional filters
5. WHEN filters are applied THEN the system SHALL display a clear indicator showing active filters with option to clear

### Requirement 12

**User Story:** Como um administrador do sistema, eu quero que todas as ações críticas sejam registradas em um log de auditoria, para que eu possa rastrear mudanças e investigar problemas.

#### Acceptance Criteria

1. WHEN a user logs in or logs out THEN the system SHALL record the event with user identifier, timestamp, and IP address
2. WHEN a permuta is created, modified, or homologated THEN the system SHALL log the action with all relevant details
3. WHEN user roles are changed THEN the system SHALL record who made the change, when, and what was modified
4. WHEN month lock status changes THEN the system SHALL log the escalante identifier and new status
5. WHEN audit logs are queried THEN the system SHALL return results in chronological order with full context

### Requirement 13

**User Story:** Como um militar, eu quero visualizar o histórico completo de uma permuta, para que eu possa acompanhar todas as etapas e ações realizadas.

#### Acceptance Criteria

1. WHEN a user views a permuta detail THEN the system SHALL display a chronological history of all actions
2. WHEN an action is recorded in history THEN the system SHALL include the actor name, action description, and timestamp
3. WHEN a permuta status changes THEN the system SHALL automatically add an entry to the history
4. WHEN a document is uploaded THEN the system SHALL record the upload event in the history
5. WHEN viewing history THEN the system SHALL display entries in reverse chronological order with most recent first

### Requirement 14

**User Story:** Como um desenvolvedor, eu quero que o sistema use uma arquitetura modular e escalável, para que novas funcionalidades possam ser adicionadas facilmente no futuro.

#### Acceptance Criteria

1. WHEN the application is structured THEN the system SHALL separate concerns into distinct layers (presentation, business logic, data access)
2. WHEN new features are added THEN the system SHALL allow integration without modifying existing core modules
3. WHEN the database schema is designed THEN the system SHALL use normalized tables with proper relationships and indexes
4. WHEN API endpoints are created THEN the system SHALL follow RESTful conventions with consistent naming and response formats
5. WHEN components are developed THEN the system SHALL use reusable patterns and avoid code duplication

### Requirement 15

**User Story:** Como um militar, eu quero que o sistema calcule automaticamente qual ala está de serviço em cada data, para que eu saiba quando posso criar permutas.

#### Acceptance Criteria

1. WHEN the system displays a calendar date THEN the system SHALL calculate and show the corresponding ala on duty
2. WHEN calculating ala rotation THEN the system SHALL use a reference date and 4-day cycle pattern
3. WHEN a user views their calendar THEN the system SHALL highlight only dates belonging to their ala
4. WHERE a user is an escalante THEN the system SHALL display all alas for all dates
5. WHEN ala calculation occurs THEN the system SHALL account for date differences including negative offsets

### Requirement 16

**User Story:** Como um usuário do sistema, eu quero receber notificações sobre ações relevantes às minhas permutas, para que eu esteja sempre informado sobre o status.

#### Acceptance Criteria

1. WHEN a permuta requires the user's action THEN the system SHALL display a visual indicator on the relevant tab
2. WHEN a user is assigned as substitute THEN the system SHALL show a notification badge
3. WHEN a permuta is homologated THEN the system SHALL notify both involved parties
4. WHEN viewing the permutas list THEN the system SHALL highlight requests that need the user's immediate attention
5. WHEN notifications are displayed THEN the system SHALL use distinct colors and icons for different action types

### Requirement 17

**User Story:** Como um militar, eu quero que o sistema seja responsivo e funcione bem em dispositivos móveis, para que eu possa acessá-lo de qualquer lugar.

#### Acceptance Criteria

1. WHEN the application is accessed on mobile devices THEN the system SHALL adapt the layout to fit smaller screens
2. WHEN touch interactions occur THEN the system SHALL respond appropriately to taps, swipes, and gestures
3. WHEN forms are displayed on mobile THEN the system SHALL use appropriate input types for better user experience
4. WHEN the calendar is viewed on mobile THEN the system SHALL provide both grid and list views for easier navigation
5. WHEN navigation occurs on mobile THEN the system SHALL use bottom tabs or hamburger menus for space efficiency

### Requirement 18

**User Story:** Como um desenvolvedor, eu quero que o sistema valide todos os dados de entrada, para que a integridade dos dados seja mantida e ataques sejam prevenidos.

#### Acceptance Criteria

1. WHEN user input is received THEN the system SHALL validate data types, formats, and ranges before processing
2. WHEN SQL queries are constructed THEN the system SHALL use parameterized queries to prevent SQL injection
3. WHEN file uploads occur THEN the system SHALL validate file types, sizes, and scan for malicious content
4. WHEN API requests are received THEN the system SHALL validate authentication tokens and user permissions
5. WHEN validation fails THEN the system SHALL return clear error messages without exposing sensitive system information

### Requirement 19

**User Story:** Como um militar da Ala Expediente, eu quero que o sistema reconheça meu esquema de trabalho diferenciado (dias úteis + serviços mensais de 24h), para que eu possa gerenciar minhas permutas de acordo com minha escala específica.

#### Acceptance Criteria

1. WHEN a user is assigned to Ala Expediente THEN the system SHALL recognize two types of work: expediente (weekdays) and serviço 24h (monthly duty)
2. WHEN displaying the calendar for Expediente users THEN the system SHALL show both expediente days and scheduled 24h service dates
3. WHEN an Expediente user creates a permuta THEN the system SHALL allow selection of permuta type (expediente day or 24h service)
4. WHEN configuring Expediente schedule THEN the system SHALL support 3 or 4 weekdays per week configuration
5. WHEN configuring Expediente 24h services THEN the system SHALL support 1 or 2 services per month configuration

### Requirement 20

**User Story:** Como um militar, eu quero que minhas credenciais e dados pessoais sejam armazenados de forma segura, para que minha privacidade seja protegida.

#### Acceptance Criteria

1. WHEN passwords are stored THEN the system SHALL hash them using bcrypt or argon2 with appropriate salt
2. WHEN sensitive data is transmitted THEN the system SHALL use HTTPS encryption for all communications
3. WHEN session tokens are generated THEN the system SHALL use cryptographically secure random values
4. WHEN personal data is accessed THEN the system SHALL log the access for audit purposes
5. WHEN data is stored in the database THEN the system SHALL encrypt sensitive fields like CPF and personal information
