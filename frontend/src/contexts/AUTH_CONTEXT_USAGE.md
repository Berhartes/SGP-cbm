# AuthContext Usage Guide

This document explains how to use the AuthContext and ProtectedRoute components in the SGP Bombeiros application.

## Overview

The authentication system provides:
- User authentication state management
- Login/logout functionality
- Password change with automatic session invalidation
- Token persistence in localStorage
- Role-based access control for routes

## Requirements Implemented

- **1.1**: User authentication with RG and password
- **1.4**: Session management with token
- **1.5**: Automatic logout on session expiration
- **2.2**: Password change functionality
- **2.5**: Session invalidation on password change

## Using the AuthContext

### 1. Basic Usage in Components

```typescript
import { useAuth } from '../contexts/AuthContext';

function MyComponent() {
  const { user, isAuthenticated, isLoading, login, logout } = useAuth();

  if (isLoading) {
    return <div>Loading...</div>;
  }

  if (!isAuthenticated) {
    return <div>Please log in</div>;
  }

  return (
    <div>
      <h1>Welcome, {user?.name}</h1>
      <p>Role: {user?.role}</p>
      <p>Ala: {user?.ala}</p>
      <button onClick={logout}>Logout</button>
    </div>
  );
}
```

### 2. Login Example

```typescript
import { useAuth } from '../contexts/AuthContext';
import { useState } from 'react';

function LoginForm() {
  const { login } = useAuth();
  const [rg, setRg] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    try {
      await login({ rg, password });
      // User is now logged in, redirect will happen automatically
    } catch (err) {
      setError('Invalid credentials');
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <input
        type="text"
        value={rg}
        onChange={(e) => setRg(e.target.value)}
        placeholder="RG"
      />
      <input
        type="password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        placeholder="Password"
      />
      {error && <p className="error">{error}</p>}
      <button type="submit">Login</button>
    </form>
  );
}
```

### 3. Password Change Example

```typescript
import { useAuth } from '../contexts/AuthContext';
import { useState } from 'react';

function ChangePasswordForm() {
  const { changePassword } = useAuth();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess(false);

    try {
      await changePassword({ currentPassword, newPassword });
      setSuccess(true);
      // User will be logged out automatically (Requirement 2.5)
    } catch (err) {
      setError('Failed to change password');
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <input
        type="password"
        value={currentPassword}
        onChange={(e) => setCurrentPassword(e.target.value)}
        placeholder="Current Password"
      />
      <input
        type="password"
        value={newPassword}
        onChange={(e) => setNewPassword(e.target.value)}
        placeholder="New Password"
      />
      {error && <p className="error">{error}</p>}
      {success && <p className="success">Password changed! Please log in again.</p>}
      <button type="submit">Change Password</button>
    </form>
  );
}
```

## Using ProtectedRoute

### 1. Basic Protected Route

Requires authentication but no specific role:

```typescript
import { Routes, Route } from 'react-router-dom';
import { ProtectedRoute } from '../components/ProtectedRoute';
import Dashboard from '../pages/Dashboard';

function AppRoutes() {
  return (
    <Routes>
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            <Dashboard />
          </ProtectedRoute>
        }
      />
    </Routes>
  );
}
```

### 2. Admin-Only Route

Requires admin or superadmin role:

```typescript
import { ProtectedRoute } from '../components/ProtectedRoute';
import AdminPanel from '../pages/AdminPanel';

<Route
  path="/admin"
  element={
    <ProtectedRoute requireAdmin>
      <AdminPanel />
    </ProtectedRoute>
  }
/>
```

### 3. Specific Role Required

Requires exact role match:

```typescript
import { ProtectedRoute } from '../components/ProtectedRoute';
import SuperAdminPanel from '../pages/SuperAdminPanel';

<Route
  path="/superadmin"
  element={
    <ProtectedRoute requiredRole="superadmin">
      <SuperAdminPanel />
    </ProtectedRoute>
  }
/>
```

### 4. Complete Routing Example

```typescript
import { Routes, Route, Navigate } from 'react-router-dom';
import { ProtectedRoute } from '../components/ProtectedRoute';
import LoginScreen from '../pages/LoginScreen';
import Dashboard from '../pages/Dashboard';
import PermutasList from '../pages/PermutasList';
import AdminPanel from '../pages/AdminPanel';
import UserManagement from '../pages/UserManagement';

function AppRoutes() {
  return (
    <Routes>
      {/* Public routes */}
      <Route path="/login" element={<LoginScreen />} />

      {/* Protected routes - any authenticated user */}
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            <Dashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/permutas"
        element={
          <ProtectedRoute>
            <PermutasList />
          </ProtectedRoute>
        }
      />

      {/* Admin routes - admin or superadmin */}
      <Route
        path="/admin"
        element={
          <ProtectedRoute requireAdmin>
            <AdminPanel />
          </ProtectedRoute>
        }
      />

      {/* Superadmin only routes */}
      <Route
        path="/admin/users"
        element={
          <ProtectedRoute requiredRole="superadmin">
            <UserManagement />
          </ProtectedRoute>
        }
      />

      {/* Default redirect */}
      <Route path="/" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}
```

## Role Hierarchy

The system has three roles:

1. **user**: Regular military personnel
   - Can create permutas
   - Can volunteer as substitute
   - Can view their own permutas
   - Can sign documents

2. **admin** (Escalante): Has all user permissions plus:
   - Can view all permutas
   - Can homologate permutas
   - Can lock/unlock months
   - Can view all alas in calendar

3. **superadmin**: Has all admin permissions plus:
   - Can manage user roles
   - Can promote/demote escalantes
   - Can access user management panel
   - Full system access

## Checking User Role in Components

```typescript
import { useAuth } from '../contexts/AuthContext';

function MyComponent() {
  const { user } = useAuth();

  const isAdmin = user?.role === 'admin' || user?.role === 'superadmin';
  const isSuperAdmin = user?.role === 'superadmin';

  return (
    <div>
      {isAdmin && <button>Admin Action</button>}
      {isSuperAdmin && <button>Super Admin Action</button>}
    </div>
  );
}
```

## Session Management

### Automatic Token Handling

The AuthContext automatically:
- Stores the JWT token in localStorage on login
- Adds the token to all API requests via axios interceptor
- Removes the token on logout
- Validates the token on app initialization

### Session Expiration

When a session expires (8-hour token expiration):
- The API will return 401 Unauthorized
- The axios interceptor will catch this
- User will be redirected to login
- Token will be cleared from localStorage

### Manual Logout

```typescript
const { logout } = useAuth();

// Call logout when user clicks logout button
await logout();
```

## First Login Detection

Check if user needs to change password:

```typescript
import { useAuth } from '../contexts/AuthContext';
import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (user?.isFirstLogin) {
      // Redirect to password change
      navigate('/change-password');
    }
  }, [user, navigate]);

  return <div>Dashboard content</div>;
}
```

## Error Handling

```typescript
import { useAuth } from '../contexts/AuthContext';
import { AxiosError } from 'axios';

function LoginForm() {
  const { login } = useAuth();
  const [error, setError] = useState('');

  const handleLogin = async (credentials) => {
    try {
      await login(credentials);
    } catch (err) {
      if (err instanceof AxiosError) {
        if (err.response?.status === 401) {
          setError('Invalid RG or password');
        } else if (err.response?.status === 403) {
          setError('Account is locked. Please try again later.');
        } else {
          setError('An error occurred. Please try again.');
        }
      }
    }
  };
}
```

## Testing

When testing components that use AuthContext:

```typescript
import { render } from '@testing-library/react';
import { AuthProvider } from '../contexts/AuthContext';
import { BrowserRouter } from 'react-router-dom';

function renderWithAuth(component) {
  return render(
    <BrowserRouter>
      <AuthProvider>
        {component}
      </AuthProvider>
    </BrowserRouter>
  );
}
```

## Best Practices

1. **Always use useAuth hook**: Don't access localStorage directly
2. **Handle loading states**: Check `isLoading` before rendering
3. **Handle errors**: Wrap auth calls in try-catch blocks
4. **Protect sensitive routes**: Use ProtectedRoute for all authenticated pages
5. **Check roles in UI**: Hide/show features based on user role
6. **Refresh user data**: Call `refreshUser()` after role changes
7. **Clear sensitive data**: Ensure logout clears all user data

## Security Considerations

1. **Token Storage**: Tokens are stored in localStorage (consider httpOnly cookies for production)
2. **Session Expiration**: 8-hour token expiration enforced by backend
3. **Password Changes**: All sessions invalidated on password change (Requirement 2.5)
4. **Role Verification**: Always verify roles on backend, frontend checks are for UX only
5. **Automatic Logout**: User logged out on 401 responses
