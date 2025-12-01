# Implementation Plan - SGP Bombeiros Auth System

## Overview

Este plano de implementação divide o desenvolvimento do Sistema de Gestão de Permutas em tarefas incrementais e gerenciáveis. Cada tarefa constrói sobre as anteriores, garantindo que o sistema seja funcional em cada etapa.

---

- [-] 1. Setup do projeto e infraestrutura base
  - Criar estrutura de pastas para monorepo (frontend/backend)
  - Configurar TypeScript para ambos os projetos
  - Configurar ESLint e Prettier
  - Criar arquivo docker-compose.yml com PostgreSQL
  - Configurar variáveis de ambiente (.env.example)
  - Inicializar repositório Git com .gitignore apropriado
  - _Requirements: 14.1, 14.2_

- [ ] 2. Configurar banco de dados e ORM
  - Instalar e configurar Prisma ORM
  - Criar schema do Prisma com todas as tabelas (users, permutas, audit_logs, sessions, etc.)
  - Gerar migrations iniciais
  - Criar seeds para dados de teste (incluindo super admin RG 54444)
  - Configurar connection pooling
  - _Requirements: 14.3, 3.1_

- [ ] 3. Implementar camada de dados (Repositories)
  - Criar UserRepository com métodos CRUD
  - Criar PermutaRepository com métodos CRUD e queries complexas
  - Criar AuditLogRepository para logging
  - Criar SessionRepository para gerenciamento de sessões
  - Criar NotificationRepository
  - Implementar tratamento de erros de banco de dados
  - _Requirements: 14.1_

- [ ] 3.1 Escrever testes unitários para repositories
  - Testar operações CRUD de UserRepository
  - Testar queries complexas de PermutaRepository
  - Testar inserção de audit logs
  - Usar banco de dados em memória para testes
  - _Requirements: 14.1_

- [ ] 4. Implementar serviço de autenticação (AuthService)
  - Implementar hash de senhas com bcrypt (12 salt rounds)
  - Criar método authenticate() com validação RG/CPF
  - Implementar geração de tokens JWT (8h expiration)
  - Criar método validateSession() para verificar tokens
  - Implementar lockout após 3 tentativas falhas (15 min)
  - Criar método changePassword() com validação de força
  - Implementar recuperação de senha com verificação RG/CPF/matrícula
  - _Requirements: 1.1, 1.2, 1.3, 1.4, 2.2, 2.3, 2.4, 19.1_

- [ ] 4.1 Escrever property test para autenticação válida
  - **Property 1: Valid credentials grant access**
  - **Validates: Requirements 1.1**

- [ ] 4.2 Escrever property test para credenciais inválidas
  - **Property 2: Invalid credentials deny access**
  - **Validates: Requirements 1.2**

- [ ] 4.3 Escrever property test para hashing de senhas
  - **Property 5: Password hashing prevents plaintext storage**
  - **Validates: Requirements 2.3, 19.1**

- [ ] 4.4 Escrever property test para invalidação de sessões
  - **Property 6: Password change invalidates sessions**
  - **Validates: Requirements 2.5**

- [ ] 5. Implementar serviço de usuários (UserService)
  - Criar método getUserByRG() com cache
  - Implementar createUser() com validação de dados
  - Criar lógica de atribuição automática de roles baseada em RG
  - Implementar promoteToEscalante() e demoteFromEscalante()
  - Criar método para verificar se RG é super admin (54444)
  - Implementar getUsersByAla() para filtros
  - _Requirements: 3.1, 3.4, 4.1, 5.2, 5.3_

- [ ] 5.1 Escrever property test para super admin
  - **Property 7: Super admin RG grants full privileges**
  - **Validates: Requirements 3.1, 3.4**

- [ ] 5.2 Escrever property test para escalantes
  - **Property 8: Escalante RG grants admin role**
  - **Validates: Requirements 4.1**

- [ ] 5.3 Escrever property test para promoção de roles
  - **Property 11: Role promotion grants privileges immediately**
  - **Validates: Requirements 5.2**

- [ ] 6. Implementar serviço de calendário (CalendarService)
  - Criar algoritmo calculateAlaForDate() com data de referência (28/11/2025, Ala 4)
  - Implementar ciclo de 4 dias para rotação de alas 1-4
  - Criar métodos getMonthStatus() e setMonthStatus()
  - Implementar validação isDateAvailableForUser()
  - Criar método getServiceDatesForUser() para range de datas
  - Adicionar suporte para datas negativas (antes da referência)
  - Implementar getExpedienteConfig() e updateExpedienteConfig()
  - Criar isExpedienteWorkday() para verificar dias úteis configurados
  - Implementar getExpedienteServicesForUser() para serviços 24h mensais
  - Criar scheduleExpedienteService() para agendar serviços 24h
  - Implementar getAvailableExpedienteServiceDates() para datas disponíveis
  - _Requirements: 15.1, 15.2, 15.5, 10.1, 10.2, 19.1, 19.2, 19.4, 19.5_

- [ ] 6.1 Escrever property test para cálculo determinístico de ala
  - **Property 40: Ala calculation is deterministic**
  - **Validates: Requirements 15.1, 15.2**

- [ ] 6.2 Escrever testes unitários para edge cases de datas
  - Testar data de referência exata
  - Testar datas antes da referência
  - Testar datas muito futuras
  - Testar transições de ano
  - _Requirements: 15.5_

- [ ] 6.3 Escrever property test para configuração de Expediente
  - **Property 58: Expediente config validates weekday count**
  - **Property 59: Expediente config validates service count**
  - **Validates: Requirements 19.4, 19.5**

- [ ] 6.4 Escrever property test para tipos de trabalho Expediente
  - **Property 55: Expediente users have two work types recognized**
  - **Validates: Requirements 19.1**

- [ ] 7. Implementar serviço de permutas (PermutaService)
  - Criar createPermuta() com validação de ala
  - Implementar geração de IDs únicos sequenciais
  - Criar lógica de status inicial baseado em presença de substituto
  - Implementar volunteerAsSubstitute() com validações
  - Criar updateStatus() com transições válidas
  - Implementar homologate() restrito a escalantes
  - Criar filterPermutas() com suporte a múltiplos filtros
  - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 7.2, 7.3, 9.2_

- [ ] 7.1 Escrever property test para validação de ala
  - **Property 13: Permuta creation validates ala ownership**
  - **Validates: Requirements 6.2**

- [ ] 7.2 Escrever property test para status inicial com substituto
  - **Property 14: Permuta with substitute has correct initial status**
  - **Validates: Requirements 6.3**

- [ ] 7.3 Escrever property test para status inicial sem substituto
  - **Property 15: Permuta without substitute is marked pending**
  - **Validates: Requirements 6.4**

- [ ] 7.4 Escrever property test para IDs únicos
  - **Property 16: Unique IDs for all permutas**
  - **Validates: Requirements 6.5**

- [ ] 7.5 Escrever property test para atualização de substituto
  - **Property 18: Volunteering updates substitute field**
  - **Validates: Requirements 7.2**

- [ ] 7.6 Escrever property test para transição de status
  - **Property 19: Substitute assignment changes status**
  - **Validates: Requirements 7.3**

- [ ] 8. Implementar serviço de auditoria (AuditService)
  - Criar logAction() genérico para qualquer ação
  - Implementar logLogin() com IP e user agent
  - Criar logPermutaAction() para ações de permutas
  - Implementar logRoleChange() para mudanças de role
  - Criar queryLogs() com filtros e paginação
  - Garantir imutabilidade dos logs (sem updates/deletes)
  - _Requirements: 12.1, 12.2, 12.3, 12.4, 12.5_

- [ ] 8.1 Escrever property test para logging de login/logout
  - **Property 34: Login/logout events are audited**
  - **Validates: Requirements 12.1**

- [ ] 8.2 Escrever property test para logging de ações de permuta
  - **Property 35: Permuta actions are audited**
  - **Validates: Requirements 12.2**

- [ ] 8.3 Escrever property test para logging de mudanças de role
  - **Property 12: Role changes are audited**
  - **Validates: Requirements 5.4**

- [ ] 9. Implementar serviço de histórico de permutas
  - Criar método addHistoryEntry() automático em mudanças de status
  - Implementar getHistory() com ordenação reversa cronológica
  - Adicionar histórico em volunteer, sign, homologate
  - Garantir que todas as entradas tenham actor, action, timestamp
  - _Requirements: 13.1, 13.2, 13.3, 13.4, 13.5_

- [ ] 9.1 Escrever property test para completude do histórico
  - **Property 37: Permuta history is complete**
  - **Validates: Requirements 13.1**

- [ ] 9.2 Escrever property test para criação automática de histórico
  - **Property 39: Status changes auto-create history entries**
  - **Validates: Requirements 13.3**

- [ ] 10. Implementar serviço de documentos (DocumentService)
  - Configurar biblioteca de geração de PDF (pdfkit ou similar)
  - Criar generatePermutaPDF() com template oficial
  - Implementar validação de arquivo (tipo PDF/P7S, tamanho máximo)
  - Criar storeDocument() com upload para filesystem ou S3
  - Implementar getDocumentUrl() para download
  - Adicionar watermark com ID da permuta
  - _Requirements: 8.1, 8.2, 8.3_

- [ ] 10.1 Escrever property test para campos obrigatórios no PDF
  - **Property 22: PDF generation includes all required fields**
  - **Validates: Requirements 8.2**

- [ ] 10.2 Escrever property test para validação de formato
  - **Property 23: File upload validates format**
  - **Validates: Requirements 8.3**

- [ ] 11. Implementar serviço de notificações (NotificationService)
  - Criar createNotification() com tipos diferentes
  - Implementar getUnreadNotifications() por usuário
  - Criar markAsRead() e markAllAsRead()
  - Implementar notifySubstituteAssignment()
  - Criar notifyHomologation() para ambas as partes
  - Adicionar notifyRoleChange()
  - _Requirements: 16.1, 16.2, 16.3, 5.5_

- [ ] 11.1 Escrever property test para notificação de substituto
  - **Property 44: Substitute assignment creates notification**
  - **Validates: Requirements 16.2**

- [ ] 11.2 Escrever property test para notificações de homologação
  - **Property 45: Homologation creates notifications for both parties**
  - **Validates: Requirements 16.3**

- [ ] 12. Checkpoint - Garantir que todos os serviços estão funcionando
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 13. Criar API REST - Rotas de autenticação
  - POST /api/auth/login - Autenticar usuário
  - POST /api/auth/logout - Invalidar sessão
  - POST /api/auth/change-password - Alterar senha
  - POST /api/auth/recover-password - Recuperar senha
  - GET /api/auth/me - Obter usuário atual
  - Implementar middleware de autenticação JWT
  - Adicionar rate limiting em rotas de auth
  - _Requirements: 1.1, 1.2, 1.4, 2.2, 2.4_

- [ ] 13.1 Escrever testes de integração para rotas de auth
  - Testar login com credenciais válidas
  - Testar login com credenciais inválidas
  - Testar lockout após 3 tentativas
  - Testar mudança de senha
  - Testar recuperação de senha
  - _Requirements: 1.1, 1.2, 1.3, 2.2, 2.4_

- [ ] 14. Criar API REST - Rotas de usuários
  - GET /api/users - Listar usuários (admin only)
  - GET /api/users/:id - Obter usuário específico
  - POST /api/users - Criar novo usuário (admin only)
  - PUT /api/users/:id/role - Alterar role (superadmin only)
  - GET /api/users/ala/:ala - Listar usuários por ala
  - Implementar middleware de autorização por role
  - _Requirements: 5.1, 5.2, 5.3_

- [ ] 14.1 Escrever property test para validação de permissões
  - **Property 49: API requests validate authentication**
  - **Validates: Requirements 18.4**

- [ ] 15. Criar API REST - Rotas de permutas
  - POST /api/permutas - Criar permuta
  - GET /api/permutas - Listar permutas com filtros
  - GET /api/permutas/:id - Obter permuta específica
  - POST /api/permutas/:id/volunteer - Voluntariar-se como substituto
  - POST /api/permutas/:id/sign - Upload de documento assinado
  - POST /api/permutas/:id/homologate - Homologar (escalante only)
  - GET /api/permutas/:id/history - Obter histórico
  - GET /api/permutas/:id/document - Download do PDF
  - Implementar validação de input com express-validator
  - _Requirements: 6.1, 6.3, 6.4, 7.1, 7.2, 8.1, 8.4, 9.2, 13.1_

- [ ] 15.1 Escrever property test para validação de input
  - **Property 46: Input validation rejects invalid data**
  - **Validates: Requirements 18.1**

- [ ] 15.2 Escrever property test para queries SQL parametrizadas
  - **Property 47: SQL queries use parameterization**
  - **Validates: Requirements 18.2**

- [ ] 16. Criar API REST - Rotas de calendário
  - GET /api/calendar/:year/:month - Obter status do mês e datas
  - PUT /api/calendar/:year/:month/status - Bloquear/desbloquear mês (escalante only)
  - GET /api/calendar/ala/:date - Calcular ala para data específica
  - GET /api/calendar/user/:userId/dates - Obter datas de serviço do usuário
  - _Requirements: 10.1, 10.2, 10.3, 15.1_

- [ ] 17. Criar API REST - Rotas de auditoria e notificações
  - GET /api/audit - Listar logs de auditoria (admin only)
  - GET /api/notifications - Obter notificações do usuário
  - PUT /api/notifications/:id/read - Marcar como lida
  - PUT /api/notifications/read-all - Marcar todas como lidas
  - _Requirements: 12.5, 16.1_

- [ ] 18. Implementar middleware de segurança
  - Configurar helmet.js para headers de segurança
  - Implementar CORS com whitelist de origens
  - Adicionar rate limiting global e por rota
  - Criar middleware de logging de requisições
  - Implementar validação de Content-Type
  - Adicionar proteção contra CSRF
  - _Requirements: 18.1, 18.4, 18.5_

- [ ] 18.1 Escrever property test para mensagens de erro seguras
  - **Property 50: Validation errors don't expose sensitive data**
  - **Validates: Requirements 18.5**

- [ ] 19. Checkpoint - Garantir que toda a API está funcionando
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 20. Setup do frontend React com TypeScript
  - Criar projeto React com Vite
  - Configurar TypeScript e tipos
  - Instalar e configurar TailwindCSS
  - Instalar React Router, React Query, Axios
  - Instalar Lucide React para ícones
  - Criar estrutura de pastas (components, pages, services, hooks, types)
  - Configurar variáveis de ambiente
  - _Requirements: 14.1_

- [ ] 21. Criar serviço de API no frontend (api.ts)
  - Configurar Axios com baseURL e interceptors
  - Criar interceptor para adicionar token JWT
  - Implementar interceptor para refresh de token
  - Criar interceptor para tratamento de erros
  - Implementar funções para todas as rotas da API
  - Adicionar tipos TypeScript para requests/responses
  - _Requirements: 14.4_

- [ ] 22. Implementar contexto de autenticação (AuthContext)
  - Criar AuthContext com estado do usuário
  - Implementar login(), logout(), changePassword()
  - Adicionar persistência de token no localStorage
  - Criar hook useAuth() para consumir contexto
  - Implementar ProtectedRoute component
  - Adicionar verificação de role para rotas admin
  - _Requirements: 1.1, 1.4, 1.5_

- [ ] 23. Criar tela de login (LoginScreen)
  - Implementar formulário com RG e senha
  - Adicionar validação de campos
  - Mostrar erros de autenticação
  - Implementar loading state durante login
  - Adicionar animações de entrada
  - Criar link para recuperação de senha
  - Implementar detecção de primeira login
  - _Requirements: 1.1, 1.2, 2.1_

- [ ] 23.1 Escrever testes E2E para login
  - Testar login com credenciais válidas
  - Testar login com credenciais inválidas
  - Testar redirecionamento após login
  - _Requirements: 1.1, 1.2_

- [ ] 24. Criar modal de mudança de senha (PasswordChangeModal)
  - Implementar formulário com senha atual e nova
  - Adicionar validação de força de senha
  - Mostrar indicador de força da senha
  - Implementar confirmação de senha
  - Adicionar feedback visual de sucesso/erro
  - Forçar mudança no primeiro login
  - _Requirements: 2.1, 2.2, 2.3_

- [ ] 25. Criar componente de calendário (CalendarView)
  - Implementar grid de calendário mensal
  - Adicionar navegação entre meses
  - Mostrar indicadores de ala para cada dia (Alas 1-4)
  - Mostrar indicadores especiais para Expediente (dias úteis + serviços 24h)
  - Implementar filtro de alas visíveis (incluindo Expediente)
  - Adicionar modo de visualização (grid/lista)
  - Mostrar status de bloqueio do mês
  - Implementar botão de bloquear/desbloquear (escalante only)
  - Destacar data atual
  - Adicionar click handler para selecionar data
  - Diferenciar visualmente dias de expediente vs serviços 24h
  - _Requirements: 10.1, 10.2, 15.3, 15.4, 16.1, 17.4, 19.2_

- [ ] 25.1 Escrever property test para visibilidade de alas
  - **Property 41: User calendar shows only their ala**
  - **Validates: Requirements 15.3**

- [ ] 25.2 Escrever property test para visibilidade de escalante
  - **Property 42: Escalante calendar shows all alas**
  - **Validates: Requirements 15.4**

- [ ] 26. Criar formulário de permuta (PermutaForm)
  - Implementar seleção de tipo (sair/entrar)
  - Adicionar seleção de tipo de permuta para Expediente (expediente/serviço 24h)
  - Adicionar seleção de substituto com dropdown
  - Implementar checkbox "Definir depois"
  - Mostrar informações da data selecionada
  - Adicionar validação de campos
  - Validar que substituto seja da mesma ala (ou Expediente)
  - Implementar preview dos dados antes de enviar
  - Adicionar feedback de sucesso/erro
  - _Requirements: 6.1, 6.3, 6.4, 19.3_

- [ ] 27. Criar lista de permutas (PermutaList)
  - Implementar card de permuta com todas as informações
  - Adicionar badges de status com cores
  - Mostrar botões de ação baseados em status e role
  - Implementar filtros (Minhas Permutas / Quadro Geral)
  - Adicionar filtro por data e mês
  - Mostrar indicador de ação necessária
  - Implementar paginação ou scroll infinito
  - Adicionar animações de entrada/saída
  - _Requirements: 7.1, 11.3, 11.4, 11.5, 16.4_

- [ ] 27.1 Escrever property test para filtro "Minhas Permutas"
  - **Property 33: "Minhas Permutas" filters by involvement**
  - **Validates: Requirements 11.3**

- [ ] 27.2 Escrever property test para quadro geral
  - **Property 17: Quadro geral shows only pending permutas**
  - **Validates: Requirements 7.1**

- [ ] 28. Criar fluxo de assinatura (SignatureFlow)
  - Implementar wizard de 3 etapas
  - Etapa 1: Download do PDF
  - Etapa 2: Link para assinador Gov.br
  - Etapa 3: Upload do documento assinado
  - Adicionar validação de arquivo
  - Mostrar progresso visual
  - Implementar feedback de sucesso
  - _Requirements: 8.1, 8.3, 8.4_

- [ ] 29. Criar visualizador de documento (DocumentPreview)
  - Implementar modal fullscreen
  - Renderizar PDF inline (usando react-pdf ou similar)
  - Adicionar controles de zoom e navegação
  - Implementar botão de download
  - Adicionar loading state
  - _Requirements: 8.1_

- [ ] 30. Criar painel de administração de usuários (UserManagement)
  - Listar todos os usuários com roles (superadmin only)
  - Implementar busca e filtros
  - Adicionar botões de promover/demover escalante
  - Mostrar confirmação antes de mudanças de role
  - Implementar feedback visual de sucesso
  - Adicionar paginação
  - _Requirements: 5.1, 5.2, 5.3_

- [ ] 31. Criar visualizador de logs de auditoria (AuditLogViewer)
  - Listar logs com paginação (admin only)
  - Implementar filtros por data, usuário, tipo de ação
  - Adicionar busca por texto
  - Mostrar detalhes expandidos de cada log
  - Implementar exportação para CSV
  - Adicionar refresh automático opcional
  - _Requirements: 12.5_

- [ ] 31.1 Criar painel de configuração de Expediente (ExpedienteConfigPanel)
  - Mostrar configuração atual (dias/semana, serviços/mês) (superadmin only)
  - Implementar seleção de 3 ou 4 dias úteis por semana
  - Adicionar seleção de 1 ou 2 serviços de 24h por mês
  - Permitir escolha de quais dias da semana são úteis (Seg-Sex)
  - Mostrar preview do impacto da mudança
  - Adicionar confirmação antes de salvar
  - Implementar agendamento de serviços 24h para usuários Expediente
  - _Requirements: 19.4, 19.5_

- [ ] 32. Criar sistema de notificações (NotificationBadge e NotificationPanel)
  - Implementar badge com contador de não lidas
  - Criar dropdown com lista de notificações
  - Adicionar ícones e cores por tipo
  - Implementar marcar como lida ao clicar
  - Adicionar botão "Marcar todas como lidas"
  - Implementar link para permuta relacionada
  - Adicionar animação de nova notificação
  - _Requirements: 16.1, 16.2, 16.3, 16.5_

- [ ] 33. Implementar navegação e layout principal
  - Criar header com logo e informações do usuário
  - Implementar tabs de navegação (Escala / Permutas)
  - Adicionar botão de logout
  - Criar sidebar para admin (opcional)
  - Implementar breadcrumbs
  - Adicionar loading states globais
  - _Requirements: 17.1_

- [ ] 34. Implementar responsividade mobile
  - Adaptar calendário para telas pequenas
  - Otimizar formulários para mobile
  - Implementar bottom navigation
  - Adicionar gestos de swipe onde apropriado
  - Testar em diferentes tamanhos de tela
  - Otimizar performance em mobile
  - _Requirements: 17.1, 17.2, 17.3, 17.5_

- [ ] 35. Adicionar tratamento de erros global
  - Criar ErrorBoundary component
  - Implementar toast notifications para erros
  - Adicionar página 404
  - Criar página de erro genérica
  - Implementar retry automático para falhas de rede
  - Adicionar logging de erros no frontend
  - _Requirements: 18.5_

- [ ] 36. Implementar otimizações de performance
  - Adicionar React.memo em componentes puros
  - Implementar virtualização para listas longas
  - Configurar code splitting por rota
  - Otimizar bundle size
  - Adicionar lazy loading de imagens
  - Implementar service worker para cache
  - _Requirements: 14.5_

- [ ] 37. Checkpoint - Garantir que o frontend está completo e funcional
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 38. Configurar Docker e docker-compose
  - Criar Dockerfile para backend
  - Criar Dockerfile para frontend
  - Configurar docker-compose com todos os serviços
  - Adicionar volumes para persistência
  - Configurar networks
  - Adicionar health checks
  - _Requirements: 14.1_

- [ ] 39. Implementar seeds e dados de teste
  - Criar seed para super admin (RG 54444, senha 0000)
  - Adicionar seeds para escalantes de teste
  - Criar seeds para militares de cada ala
  - Adicionar permutas de exemplo em vários status
  - Criar script de reset do banco
  - _Requirements: 3.1_

- [ ] 40. Configurar CI/CD pipeline
  - Criar workflow do GitHub Actions
  - Adicionar stage de lint e type check
  - Configurar execução de testes
  - Adicionar build de Docker images
  - Configurar deploy automático (opcional)
  - Adicionar notificações de falha
  - _Requirements: 14.1_

- [ ] 41. Documentação final
  - Criar README.md com instruções de setup
  - Documentar variáveis de ambiente
  - Adicionar guia de desenvolvimento
  - Criar documentação da API (Swagger/OpenAPI)
  - Documentar fluxos principais
  - Adicionar troubleshooting guide
  - _Requirements: 14.1_

- [ ] 42. Checkpoint final - Validação completa do sistema
  - Ensure all tests pass, ask the user if questions arise.
