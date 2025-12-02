# AuthContext Implementation

## Overview

This document describes the implementation of the authentication context (Task 22) for the SGP Bombeiros frontend application.

## Requirements Implemented

- **1.1**: User authentication with RG and password
- **1.4**: Session management with JWT tokens
- **1.5**: Automatic logout on session expiration
- **2.2**: Password change functionality
- **2.5**: Session invalidation on password change

## Files Created

### 1. `src/contexts/AuthContext.tsx`

The main authentication context that manages:
- User authentication state
- Login/logout functionality
- Password change with automatic session invalidation
- Token persistence in localStorage
- Automatic user data fetching on app initialization

**Key Features:**
- Stores JWT token in localStorage for persistence
- Automatically fetches user data on mount if token exists
- Clears invalid tokens on initialization failure
- Implements all auth operations (login, logout, changePassword)
- Provides `refreshUser()` method for updating user data after role changes

**Exports:**
- `AuthProvider`: React context provider component
- `useAuth()`: Custom hook for accessing auth context

### 2. `src/components/ProtectedRoute.tsx`

Route protection component with role-based access control:
- Requires authentication for all wrapped routes
- Supports specific role requirements (`requiredRole`)
- Supports admin-level access (`requireAdmin` for admin or superadmin)
- Shows loading state while checking authentication
- Redirects to login if not authenticated
- Shows access denied message if insufficient permissions
- Preserves location state for post-login redirect

**Exports:**
- `ProtectedRoute`: Component for protecting routes
- `withAuth()`: HOC version for alternative usage patterns

### 3. `src/contexts/index.ts`

Centralized export file for context-related exports.

### 4. `src/contexts/AUTH_CONTEXT_USAGE.md`

Comprehensive usage guide with examples for:
- Basic AuthContext usage
- Login implementation
- Password change implementation
- ProtectedRoute usage patterns
- Role-based access control
- Error handling
- Testing approaches

### 5. `src/examples/AuthExample.tsx`

Working example component demonstrating:
- Login form with error handling
- User information display
- Password change form
- Role-based content rendering
- Loading states
- Success/error feedback

### 6. `frontend/AUTH_CONTEXT_IMPLEMENTATION.md`

This documentation file.

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                         App.tsx                              │
│  ┌────────────────────────────────────────────────────────┐ │
│  │              QueryClientProvider                        │ │
│  │  ┌──────────────────────────────────────────────────┐  │ │
│  │  │            BrowserRouter                          │  │ │
│  │  │  ┌────────────────────────────────────────────┐  │  │ │
│  │  │  │          AuthProvider                       │  │  │ │
│  │  │  │  - Manages user state                       │  │  │ │
│  │  │  │  - Handles login/logout                     │  │  │ │
│  │  │  │  - Persists token in localStorage           │  │  │ │
│  │  │  │  - Provides useAuth() hook                  │  │  │ │
│  │  │  │                                              │  │  │ │
│  │  │  │  ┌────────────────────────────────────┐    │  │  │ │
│  │  │  │  │         Routes                      │    │  │  │ │
│  │  │  │  │  ┌──────────────────────────────┐  │    │  │  │ │
│  │  │  │  │  │    ProtectedRoute            │  │    │  │  │ │
│  │  │  │  │  │  - Checks authentication     │  │    │  │  │ │
│  │  │  │  │  │  - Verifies roles            │  │    │  │  │ │
│  │  │  │  │  │  - Redirects if needed       │  │    │  │  │ │
│  │  │  │  │  │                              │  │    │  │  │ │
│  │  │  │  │  │  ┌────────────────────────┐ │  │    │  │  │ │
│  │  │  │  │  │  │   Page Component       │ │  │    │  │  │ │
│  │  │  │  │  │  │   - Uses useAuth()     │ │  │    │  │  │ │
│  │  │  │  │  │  │   - Accesses user data │ │  │    │  │  │ │
│  │  │  │  │  │  └────────────────────────┘ │  │    │  │  │ │
│  │  │  │  │  └──────────────────────────────┘  │    │  │  │ │
│  │  │  │  └────────────────────────────────────┘    │  │  │ │
│  │  │  └────────────────────────────────────────────┘  │  │ │
│  │  └──────────────────────────────────────────────────┘  │ │
│  └────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────┘
```

## Authentication Flow

### 1. App Initialization

```
App Starts
    ↓
AuthProvider mounts
    ↓
Check localStorage for 'auth_token'
    ↓
    ├─ Token exists
    │   ↓
    │   Fetch user data from /api/auth/me
    │   ↓
    │   ├─ Success: Set user state
    │   └─ Failure: Clear token, set user to null
    │
    └─ No token: Set user to null
    ↓
Set isLoading to false
    ↓
Render app
```

### 2. Login Flow

```
User submits login form
    ↓
Call authAPI.login({ rg, password })
    ↓
    ├─ Success
    │   ↓
    │   Store token in localStorage
    │   ↓
    │   Update user state
    │   ↓
    │   User is authenticated
    │
    └─ Failure
        ↓
        Clear any existing auth state
        ↓
        Throw error to component
```

### 3. Logout Flow

```
User clicks logout
    ↓
Call authAPI.logout()
    ↓
(API invalidates session on server)
    ↓
Remove token from localStorage
    ↓
Clear user state
    ↓
User is logged out
```

### 4. Password Change Flow

```
User submits password change form
    ↓
Call authAPI.changePassword({ currentPassword, newPassword })
    ↓
    ├─ Success
    │   ↓
    │   Server invalidates all sessions (Requirement 2.5)
    │   ↓
    │   Call logout() locally
    │   ↓
    │   User must log in again
    │
    └─ Failure
        ↓
        Throw error to component
```

### 5. Protected Route Flow

```
User navigates to protected route
    ↓
ProtectedRoute component renders
    ↓
Check isLoading
    ├─ true: Show loading spinner
    └─ false: Continue
    ↓
Check isAuthenticated
    ├─ false: Redirect to /login
    └─ true: Continue
    ↓
Check role requirements (if any)
    ├─ Insufficient: Show access denied
    └─ Sufficient: Render children
```

## Integration with API Service

The AuthContext works seamlessly with the existing API service (`src/services/api.ts`):

1. **Token Injection**: The axios interceptor automatically adds the token from localStorage to all requests
2. **401 Handling**: The axios interceptor catches 401 responses and redirects to login
3. **Automatic Logout**: Invalid tokens trigger automatic logout and redirect

## Role-Based Access Control

### Role Hierarchy

```
superadmin (highest privileges)
    ↓
admin (escalante)
    ↓
user (regular military)
```

### Usage Patterns

**1. Require any authenticated user:**
```tsx
<ProtectedRoute>
  <Component />
</ProtectedRoute>
```

**2. Require admin or superadmin:**
```tsx
<ProtectedRoute requireAdmin>
  <AdminComponent />
</ProtectedRoute>
```

**3. Require specific role:**
```tsx
<ProtectedRoute requiredRole="superadmin">
  <SuperAdminComponent />
</ProtectedRoute>
```

**4. Conditional rendering in components:**
```tsx
const { user } = useAuth();
const isAdmin = user?.role === 'admin' || user?.role === 'superadmin';

{isAdmin && <AdminButton />}
```

## Security Considerations

### Token Storage

- **Current**: Tokens stored in localStorage
- **Consideration**: localStorage is vulnerable to XSS attacks
- **Future Enhancement**: Consider httpOnly cookies for production

### Session Management

- **8-hour expiration**: Enforced by backend JWT token
- **Automatic logout**: On 401 responses
- **Session invalidation**: All sessions cleared on password change

### Role Verification

- **Frontend checks**: For UX only (hiding/showing UI elements)
- **Backend verification**: Always required for actual authorization
- **Never trust client**: All permissions verified on server

## Testing Recommendations

### Unit Tests

Test the AuthContext provider:
```typescript
describe('AuthContext', () => {
  it('should initialize with no user', () => {
    // Test initial state
  });

  it('should login successfully', async () => {
    // Test login flow
  });

  it('should logout successfully', async () => {
    // Test logout flow
  });

  it('should handle password change', async () => {
    // Test password change and automatic logout
  });
});
```

### Integration Tests

Test ProtectedRoute:
```typescript
describe('ProtectedRoute', () => {
  it('should redirect to login when not authenticated', () => {
    // Test redirect behavior
  });

  it('should render children when authenticated', () => {
    // Test successful access
  });

  it('should show access denied for insufficient role', () => {
    // Test role-based access
  });
});
```

## Usage Examples

See `src/contexts/AUTH_CONTEXT_USAGE.md` for comprehensive usage examples.

See `src/examples/AuthExample.tsx` for a working demonstration component.

## Future Enhancements

1. **Token Refresh**: Implement automatic token refresh before expiration
2. **Remember Me**: Optional persistent sessions
3. **Multi-device Management**: View and revoke sessions from other devices
4. **Two-Factor Authentication**: Additional security layer
5. **Session Activity Tracking**: Last active timestamp
6. **Biometric Authentication**: For mobile apps

## Troubleshooting

### User not persisting after refresh

**Cause**: Token might be invalid or expired
**Solution**: Check browser console for errors, verify token in localStorage

### Infinite redirect loop

**Cause**: Protected route redirecting to login, which redirects back
**Solution**: Ensure login route is not wrapped in ProtectedRoute

### Role checks not working

**Cause**: User data might not be loaded yet
**Solution**: Check `isLoading` before checking user role

### Password change not logging out

**Cause**: Error in logout flow
**Solution**: Check network tab for API errors, verify logout endpoint

## Maintenance Notes

- Keep token expiration in sync with backend (currently 8 hours)
- Update role types if new roles are added to the system
- Monitor localStorage usage for quota issues
- Consider implementing token refresh before implementing longer sessions

## Related Files

- `src/services/api.ts`: API service with axios interceptors
- `src/types/index.ts`: TypeScript type definitions
- `src/hooks/useLocalStorage.ts`: localStorage utility hook
- `backend/src/routes/auth.ts`: Backend authentication routes
- `backend/src/services/authService.ts`: Backend authentication service

## Conclusion

The AuthContext implementation provides a robust, type-safe authentication system that:
- Manages user state centrally
- Persists sessions across page refreshes
- Handles token lifecycle automatically
- Provides role-based access control
- Integrates seamlessly with the existing API service
- Follows React best practices
- Implements all specified requirements

The system is ready for use in building the remaining frontend components (login screen, dashboard, etc.).
