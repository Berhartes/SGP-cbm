# Services Layer

This directory contains the business logic services for the SGP Bombeiros system.

## AuthService

The AuthService handles all authentication and authorization operations.

### Usage Examples

#### 1. Authenticate User

```typescript
import { authService } from './services/authService';

const result = await authService.authenticate(
  '12345',           // RG
  'password123',     // Password
  '192.168.1.1',    // IP Address (optional)
  'Mozilla/5.0...'  // User Agent (optional)
);

if (result.success) {
  console.log('User:', result.user);
  console.log('Token:', result.token);
} else {
  console.log('Error:', result.message);
}
```

#### 2. Validate Session

```typescript
const validation = await authService.validateSession(token);

if (validation.valid) {
  console.log('User:', validation.user);
} else {
  console.log('Invalid or expired session');
}
```

#### 3. Change Password

```typescript
const result = await authService.changePassword(
  userId,
  'currentPassword123',
  'newPassword456'
);

if (result.success) {
  console.log('Password changed successfully');
  // All sessions have been invalidated
} else {
  console.log('Error:', result.message);
}
```

#### 4. Recover Password

```typescript
const result = await authService.recoverPassword(
  '12345',           // RG
  '12345678901',     // CPF
  '999999'           // Matricula
);

if (result.success) {
  console.log('Temporary password:', result.temporaryPassword);
  // Send this to the user via secure channel
} else {
  console.log('Error:', result.message);
}
```

#### 5. Check Account Lock Status

```typescript
const isLocked = await authService.isAccountLocked(userId);

if (isLocked) {
  console.log('Account is currently locked');
}
```

#### 6. Logout

```typescript
await authService.logout(
  token,
  userId,
  '192.168.1.1'  // IP Address (optional)
);
```

### Password Validation

The service enforces the following password requirements:
- Minimum 8 characters
- At least one letter (a-z, A-Z)
- At least one number (0-9)

You can validate a password before attempting to change it:

```typescript
const validation = authService.validatePasswordStrength('mypassword123');

if (validation.valid) {
  console.log('Password is valid');
} else {
  console.log('Error:', validation.message);
}
```

### Security Features

1. **Bcrypt Hashing**: All passwords are hashed with 12 salt rounds
2. **JWT Tokens**: 8-hour expiration on all session tokens
3. **Account Lockout**: 3 failed attempts = 15 minute lockout
4. **Session Invalidation**: Password changes invalidate all sessions
5. **Audit Logging**: All authentication events are logged

### Error Handling

All methods return structured results with success flags and messages:

```typescript
interface AuthResult {
  success: boolean;
  user?: UserData;
  token?: string;
  message?: string;
}

interface PasswordChangeResult {
  success: boolean;
  message: string;
}

interface PasswordRecoveryResult {
  success: boolean;
  message: string;
  temporaryPassword?: string;
}
```

### Testing

Run the test suite:

```bash
npm test -- authService.test.ts
```

Property-based tests use fast-check to verify:
- Valid credentials always grant access
- Invalid credentials always deny access
- Passwords are never stored in plaintext
- Password changes invalidate all sessions

## UserService

(To be implemented in Task 5)

## CalendarService

(To be implemented in Task 6)

## PermutaService

(To be implemented in Task 7)
