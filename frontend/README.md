# SGP Bombeiros - Frontend

Sistema de Gestão de Permutas dos Bombeiros - Interface Web

## 🚀 Tecnologias

- **React 18+** - Biblioteca UI
- **TypeScript** - Tipagem estática
- **Vite** - Build tool e dev server
- **TailwindCSS** - Framework CSS utilitário
- **React Router** - Roteamento
- **React Query (@tanstack/react-query)** - Gerenciamento de estado e cache
- **Axios** - Cliente HTTP
- **Lucide React** - Biblioteca de ícones

## 📁 Estrutura de Pastas

```
src/
├── components/     # Componentes reutilizáveis
├── pages/          # Componentes de página
├── services/       # Serviços de API e utilitários
├── hooks/          # Custom React hooks
├── types/          # Definições de tipos TypeScript
├── config/         # Configurações da aplicação
├── App.tsx         # Componente raiz
├── main.tsx        # Entry point
└── index.css       # Estilos globais
```

## 🛠️ Configuração

### Variáveis de Ambiente

Crie um arquivo `.env` na raiz do diretório frontend:

```env
VITE_API_BASE_URL=http://localhost:3000
```

### Instalação

```bash
# Instalar dependências
npm install

# Iniciar servidor de desenvolvimento
npm run dev

# Build para produção
npm run build

# Preview do build de produção
npm run preview

# Lint
npm run lint

# Format
npm run format
```

## 🔧 Desenvolvimento

### Servidor de Desenvolvimento

O servidor de desenvolvimento roda na porta 5173 por padrão e possui proxy configurado para a API backend:

```
http://localhost:5173
```

Requisições para `/api/*` são automaticamente redirecionadas para `http://localhost:3000/api/*`.

### React Query

O React Query está configurado com:
- Cache de 5 minutos (staleTime)
- Retry automático (1 tentativa)
- Sem refetch ao focar na janela

### Axios Interceptors

O cliente Axios possui interceptors configurados para:
- Adicionar automaticamente o token JWT nas requisições
- Tratar erros de autenticação (401) redirecionando para login
- Logging de erros de rede e servidor

## 📝 Próximos Passos

1. Implementar contexto de autenticação (AuthContext)
2. Criar telas de login e recuperação de senha
3. Desenvolver componentes de calendário
4. Implementar formulários de permuta
5. Criar painéis administrativos

## 🎨 Estilo

O projeto usa TailwindCSS para estilização. Classes utilitárias podem ser usadas diretamente nos componentes.

## 🔐 Autenticação

O token JWT é armazenado no localStorage com a chave `auth_token` e automaticamente incluído em todas as requisições através do interceptor do Axios.

## 📚 Documentação

Para mais informações sobre as tecnologias utilizadas:

- [React](https://react.dev/)
- [TypeScript](https://www.typescriptlang.org/)
- [Vite](https://vitejs.dev/)
- [TailwindCSS](https://tailwindcss.com/)
- [React Router](https://reactrouter.com/)
- [React Query](https://tanstack.com/query/latest)
- [Axios](https://axios-http.com/)
- [Lucide Icons](https://lucide.dev/)
