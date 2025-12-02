# Frontend Structure Documentation

## Overview

This document describes the folder structure and organization of the SGP Bombeiros frontend application.

## Directory Structure

```
frontend/
├── src/
│   ├── components/         # Reusable UI components
│   │   └── .gitkeep
│   ├── pages/              # Page-level components (routes)
│   │   └── .gitkeep
│   ├── services/           # API services and utilities
│   │   ├── api.ts          # Axios configuration with interceptors
│   │   └── .gitkeep
│   ├── hooks/              # Custom React hooks
│   │   └── .gitkeep
│   ├── types/              # TypeScript type definitions
│   │   ├── index.ts        # Main type definitions
│   │   └── .gitkeep
│   ├── config/             # Application configuration
│   │   └── env.ts          # Environment variables configuration
│   ├── App.tsx             # Root application component
│   ├── main.tsx            # Application entry point
│   ├── index.css           # Global styles with Tailwind directives
│   └── vite-env.d.ts       # Vite environment type definitions
├── public/                 # Static assets
├── dist/                   # Build output (generated)
├── node_modules/           # Dependencies (generated)
├── .env                    # Environment variables (local)
├── .env.example            # Environment variables template
├── index.html              # HTML entry point
├── package.json            # Project dependencies and scripts
├── tsconfig.json           # TypeScript configuration
├── tsconfig.node.json      # TypeScript config for Node scripts
├── vite.config.ts          # Vite configuration
├── tailwind.config.js      # TailwindCSS configuration
├── postcss.config.js       # PostCSS configuration
├── .eslintrc.cjs           # ESLint configuration
├── .prettierrc             # Prettier configuration
├── Dockerfile              # Docker configuration
├── README.md               # Project documentation
└── STRUCTURE.md            # This file

```

## Directory Purposes

### `/src/components`
Contains reusable React components that can be used across multiple pages.

**Examples:**
- Button, Input, Modal components
- CalendarView, PermutaCard
- NotificationBadge, UserAvatar
- Form components (PermutaForm, PasswordChangeModal)

**Guidelines:**
- Components should be self-contained and reusable
- Each component should have its own file or folder
- Use TypeScript interfaces for props
- Include PropTypes or TypeScript types

### `/src/pages`
Contains page-level components that represent different routes in the application.

**Examples:**
- LoginScreen
- DashboardPage
- PermutasPage
- CalendarPage
- AdminPanel
- AuditLogViewer

**Guidelines:**
- One page per route
- Pages compose multiple components
- Handle route-specific logic and data fetching

### `/src/services`
Contains API service functions and utility modules.

**Current files:**
- `api.ts` - Axios instance with interceptors

**Future additions:**
- `authService.ts` - Authentication API calls
- `permutaService.ts` - Permuta-related API calls
- `userService.ts` - User management API calls
- `calendarService.ts` - Calendar API calls
- `notificationService.ts` - Notification API calls

**Guidelines:**
- Each service file handles a specific domain
- Use TypeScript for type safety
- Export functions that return Promises
- Handle errors appropriately

### `/src/hooks`
Contains custom React hooks for shared logic.

**Future additions:**
- `useAuth.ts` - Authentication state and methods
- `usePermuta.ts` - Permuta-related operations
- `useCalendar.ts` - Calendar state and calculations
- `useNotifications.ts` - Notification management
- `useDebounce.ts` - Debounce utility hook
- `useLocalStorage.ts` - LocalStorage wrapper

**Guidelines:**
- Hooks should start with "use"
- Extract reusable stateful logic
- Follow React hooks rules
- Document hook parameters and return values

### `/src/types`
Contains TypeScript type definitions and interfaces.

**Current files:**
- `index.ts` - Main type definitions (User, Permuta, etc.)

**Guidelines:**
- Define interfaces for all data models
- Export types for use across the application
- Keep types synchronized with backend models
- Use discriminated unions for status types

### `/src/config`
Contains application configuration files.

**Current files:**
- `env.ts` - Environment variable access

**Future additions:**
- `constants.ts` - Application constants
- `routes.ts` - Route definitions
- `theme.ts` - Theme configuration

**Guidelines:**
- Centralize configuration
- Use type-safe access to environment variables
- Document all configuration options

## Key Files

### `App.tsx`
The root component that sets up:
- React Query Provider
- React Router
- Global providers and context

### `main.tsx`
Application entry point that:
- Renders the App component
- Imports global styles
- Sets up React root

### `api.ts`
Axios configuration with:
- Base URL from environment
- Request interceptor for JWT tokens
- Response interceptor for error handling
- Automatic token refresh logic

### `types/index.ts`
Comprehensive type definitions including:
- User, Permuta, Notification models
- API request/response types
- Enums for status and roles
- Filter and configuration types

## Naming Conventions

### Files
- Components: PascalCase (e.g., `UserCard.tsx`)
- Hooks: camelCase with "use" prefix (e.g., `useAuth.ts`)
- Services: camelCase (e.g., `authService.ts`)
- Types: camelCase (e.g., `index.ts`)
- Config: camelCase (e.g., `env.ts`)

### Components
- Use PascalCase for component names
- Use descriptive names that indicate purpose
- Suffix with component type if needed (e.g., `LoginScreen`, `PermutaForm`)

### Functions
- Use camelCase for function names
- Use verb-noun pattern (e.g., `getUserById`, `createPermuta`)
- Be descriptive and specific

### Types/Interfaces
- Use PascalCase for type/interface names
- Prefix interfaces with "I" only if needed for clarity
- Use descriptive names (e.g., `User`, `PermutaStatus`)

## Best Practices

1. **Component Organization**
   - Keep components small and focused
   - Extract reusable logic into hooks
   - Use composition over inheritance

2. **Type Safety**
   - Always define types for props and state
   - Use strict TypeScript configuration
   - Avoid `any` type

3. **State Management**
   - Use React Query for server state
   - Use Context API for global client state
   - Keep local state in components when possible

4. **Styling**
   - Use TailwindCSS utility classes
   - Create custom components for repeated patterns
   - Keep styles close to components

5. **API Calls**
   - Use React Query hooks for data fetching
   - Handle loading and error states
   - Implement proper error boundaries

6. **Testing**
   - Write tests for critical components
   - Test user interactions
   - Mock API calls in tests

## Environment Variables

All environment variables must be prefixed with `VITE_` to be exposed to the client.

**Available variables:**
- `VITE_API_BASE_URL` - Backend API base URL

**Usage:**
```typescript
import { config } from './config/env';
const apiUrl = config.apiBaseUrl;
```

## Development Workflow

1. **Start development server:**
   ```bash
   npm run dev
   ```

2. **Type checking:**
   ```bash
   npx tsc --noEmit
   ```

3. **Linting:**
   ```bash
   npm run lint
   ```

4. **Formatting:**
   ```bash
   npm run format
   ```

5. **Build for production:**
   ```bash
   npm run build
   ```

## Next Steps

The following components and features need to be implemented:

1. **Authentication Module**
   - AuthContext and useAuth hook
   - LoginScreen component
   - PasswordChangeModal component
   - Protected route wrapper

2. **Permuta Management**
   - CalendarView component
   - PermutaForm component
   - PermutaList component
   - SignatureFlow component

3. **Admin Features**
   - UserManagement component
   - AuditLogViewer component
   - ExpedienteConfigPanel component

4. **Notifications**
   - NotificationBadge component
   - NotificationPanel component

5. **Layout**
   - Header component
   - Navigation component
   - Layout wrapper

Refer to the tasks.md file in the specs directory for the complete implementation plan.
