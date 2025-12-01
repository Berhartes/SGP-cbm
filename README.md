# SGP Bombeiros - Sistema de Gestão de Permutas

Sistema de gestão de permutas (trocas de serviço) para o Corpo de Bombeiros Militar do Estado do Rio de Janeiro.

## Estrutura do Projeto

Este é um monorepo contendo:

- **frontend/**: Aplicação React com TypeScript e TailwindCSS
- **backend/**: API REST com Node.js, Express e PostgreSQL

## Pré-requisitos

- Node.js 18+
- Docker e Docker Compose
- npm ou yarn

## Configuração Inicial

### 1. Clonar o repositório

```bash
git clone <repository-url>
cd sgp-bombeiros
```

### 2. Configurar variáveis de ambiente

**Backend:**
```bash
cd backend
cp .env.example .env
# Edite o arquivo .env com suas configurações
```

**Frontend:**
```bash
cd frontend
cp .env.example .env
# Edite o arquivo .env com suas configurações
```

### 3. Iniciar o banco de dados

```bash
docker-compose up -d postgres
```

### 4. Instalar dependências

**Backend:**
```bash
cd backend
npm install
```

**Frontend:**
```bash
cd frontend
npm install
```

## Desenvolvimento

### Iniciar o backend

```bash
cd backend
npm run dev
```

O servidor estará disponível em `http://localhost:3000`

### Iniciar o frontend

```bash
cd frontend
npm run dev
```

A aplicação estará disponível em `http://localhost:5173`

## Scripts Disponíveis

### Backend

- `npm run dev` - Inicia o servidor em modo desenvolvimento
- `npm run build` - Compila o TypeScript
- `npm start` - Inicia o servidor em produção
- `npm run lint` - Executa o linter
- `npm run format` - Formata o código com Prettier

### Frontend

- `npm run dev` - Inicia o servidor de desenvolvimento
- `npm run build` - Cria build de produção
- `npm run preview` - Preview do build de produção
- `npm run lint` - Executa o linter
- `npm run format` - Formata o código com Prettier

## Docker

Para executar toda a aplicação com Docker:

```bash
docker-compose up -d
```

Isso iniciará:
- PostgreSQL na porta 5432
- Backend na porta 3000
- Frontend na porta 5173

## Tecnologias

### Frontend
- React 18
- TypeScript
- TailwindCSS
- React Router
- Axios
- React Query
- Lucide React (ícones)

### Backend
- Node.js
- Express
- TypeScript
- PostgreSQL
- Prisma ORM
- bcrypt
- JWT
- express-validator

## Estrutura de Pastas

```
sgp-bombeiros/
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── services/
│   │   ├── hooks/
│   │   ├── types/
│   │   ├── App.tsx
│   │   └── main.tsx
│   ├── package.json
│   └── tsconfig.json
├── backend/
│   ├── src/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── repositories/
│   │   ├── middleware/
│   │   ├── types/
│   │   └── index.ts
│   ├── prisma/
│   ├── package.json
│   └── tsconfig.json
├── docker-compose.yml
└── README.md
```

## Licença

Proprietary - Corpo de Bombeiros Militar do Estado do Rio de Janeiro
