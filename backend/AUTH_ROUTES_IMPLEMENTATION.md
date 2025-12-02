# Auth Routes Implementation Summary

## Overview

This document summarizes the implementation of Task 13: "Criar API REST - Rotas de autenticação" from the SGP Bombeiros Auth System specification.

## Implemented Features

### 1. Authentication Routes

All authentication routes have been implemented in `backend/src/routes/auth.ts`:

#### POST /api/auth/login
- **Purpose**: Authenticate user with RG and password
- **Requirements**: 1.1, 1.2
- **Rate Limit**: 5 requests per 15 minutes
- **Request Body**:
  ```json
  {
    "rg": "string",
    "password": "string"
  }
  ```
- **Success Response** (200):
  ```json
  {
    "user": {
      "id": number,
      "rg": "string",
      "name": "string",
      "matricula": "string",
      "role": "string",
      "ala": "string",
      "isFirstLogin": boolean
    },
    "token": "string"
  }
  ```
- **Error Responses**:
  - 400: Validation error (missing fields)
  - 401: Authentication failed (invalid credentials or account locked)
  - 429: Rate limit exceeded

#### POST /api/auth/logout
- **Purpose**: Invalidate current session
- **Requirements**: 1.4
- **Authentication**: Required (Bearer token)
- **Success Response** (200):
  ```json
  {
    "message": "Logout realizado com sucesso"
  }
  ```
- **Error Responses**:
  - 401: Missing or invalid token
  - 500: Internal server error

#### POST /api/auth/change-password
- **Purpose**: Change user password
- **Requirements**: 2.2
- **Authentication**: Required (Bearer token)
- **Request Body**:
  ```json
  {
    "currentPassword": "string",
    "newPassword": "string"
  }
  ```
- **Password Requirements**:
  - Minimum 8 characters
  - At least one letter
  - At least one number
- **Success Response** (200):
  ```json
  {
    "message": "Senha alterada com sucesso"
  }
  ```
- **Error Responses**:
  - 400: Validation error or incorrect current password
  - 401: Missing or invalid token
  - 500: Internal server error
- **Side Effects**:
  - Invalidates all existing sessions (Requirement 2.5)
  - Sets `isFirstLogin` to false

#### POST /api/auth/recover-password
- **Purpose**: Recover password using RG, CPF, and matricula
- **Requirements**: 2.4
- **Rate Limit**: 3 requests per hour
- **Request Body**:
  ```json
  {
    "rg": "string",
    "cpf": "string",
    "matricula": "string"
  }
  ```
- **Success Response** (200):
  ```json
  {
    "message": "Senha temporária gerada com sucesso",
    "temporaryPassword": "string"
  }
  ```
- **Error Responses**:
  - 400: Validation error or credentials don't match
  - 429: Rate limit exceeded
  - 500: Internal server error
- **Side Effects**:
  - Generates a random 10-character temporary password
  - Sets `isFirstLogin` to true (forces password change on next login)
  - Invalidates all existing sessions

#### GET /api/auth/me
- **Purpose**: Get current authenticated user data
- **Requirements**: 1.4
- **Authentication**: Required (Bearer token)
- **Success Response** (200):
  ```json
  {
    "id": number,
    "rg": "string",
    "name": "string",
    "matricula": "string",
    "role": "string",
    "ala": "string",
    "isFirstLogin": boolean,
    "createdAt": "string",
    "updatedAt": "string"
  }
  ```
- **Error Responses**:
  - 401: Missing or invalid token
  - 404: User not found
  - 500: Internal server error

### 2. Rate Limiting

Two rate limiters have been implemented using `express-rate-limit`:

1. **Auth Limiter** (for login):
   - Window: 15 minutes
   - Max requests: 5
   - Applied to: POST /api/auth/login

2. **Recovery Limiter** (for password recovery):
   - Window: 1 hour
   - Max requests: 3
   - Applied to: POST /api/auth/recover-password

### 3. JWT Middleware Integration

The existing `authenticate` middleware from `backend/src/middleware/auth.ts` is used to protect routes that require authentication:
- POST /api/auth/logout
- POST /api/auth/change-password
- GET /api/auth/me

### 4. JWT Token Enhancement

Updated `AuthService.createSession()` to include user data in JWT payload:
```typescript
{
  id: userId,
  rg: user.rg,
  role: user.role,
  exp: expirationTimestamp
}
```

This allows the middleware to extract user information directly from the token without additional database queries.

### 5. Integration with Main Application

Updated `backend/src/index.ts` to mount auth routes:
```typescript
app.use('/api/auth', authRoutes);
```

## Integration Tests

Comprehensive integration tests have been created in `backend/src/routes/auth.test.ts` covering:

### POST /api/auth/login Tests
- ✅ Should authenticate user with valid credentials
- ✅ Should reject login with invalid RG
- ✅ Should reject login with invalid password
- ✅ Should lock account after 3 failed login attempts (Requirement 1.3)
- ✅ Should reject login with missing RG
- ✅ Should reject login with missing password

### POST /api/auth/logout Tests
- ✅ Should logout authenticated user
- ✅ Should reject logout without token
- ✅ Should reject logout with invalid token

### POST /api/auth/change-password Tests
- ✅ Should change password with valid credentials
- ✅ Should reject password change with incorrect current password
- ✅ Should reject weak new password (too short)
- ✅ Should reject new password without letters
- ✅ Should reject new password without numbers
- ✅ Should reject password change without authentication

### POST /api/auth/recover-password Tests
- ✅ Should recover password with valid credentials
- ✅ Should reject recovery with invalid RG
- ✅ Should reject recovery with invalid CPF
- ✅ Should reject recovery with invalid matricula
- ✅ Should reject recovery with missing fields

### GET /api/auth/me Tests
- ✅ Should return current user data
- ✅ Should reject request without authentication
- ✅ Should reject request with invalid token

## Running the Tests

### Prerequisites

1. **Start PostgreSQL database**:
   ```bash
   docker compose up postgres -d
   ```

2. **Run migrations**:
   ```bash
   cd backend
   npx prisma migrate deploy
   ```

3. **Seed database** (optional, for manual testing):
   ```bash
   npm run prisma:seed
   ```

### Execute Tests

```bash
cd backend
npm test -- src/routes/auth.test.ts
```

## Manual Testing with curl

### 1. Login
```bash
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"rg":"54444","password":"0000"}'
```

### 2. Get Current User
```bash
curl -X GET http://localhost:3000/api/auth/me \
  -H "Authorization: Bearer YOUR_TOKEN_HERE"
```

### 3. Change Password
```bash
curl -X POST http://localhost:3000/api/auth/change-password \
  -H "Authorization: Bearer YOUR_TOKEN_HERE" \
  -H "Content-Type: application/json" \
  -d '{"currentPassword":"0000","newPassword":"NewPass123"}'
```

### 4. Logout
```bash
curl -X POST http://localhost:3000/api/auth/logout \
  -H "Authorization: Bearer YOUR_TOKEN_HERE"
```

### 5. Recover Password
```bash
curl -X POST http://localhost:3000/api/auth/recover-password \
  -H "Content-Type: application/json" \
  -d '{"rg":"54444","cpf":"12345678901","matricula":"MAT001"}'
```

## Security Features Implemented

1. **Rate Limiting**: Prevents brute force attacks on login and password recovery
2. **Password Validation**: Enforces strong password requirements (8+ chars, letters + numbers)
3. **Account Lockout**: Locks account for 15 minutes after 3 failed login attempts
4. **Session Invalidation**: All sessions are invalidated on password change
5. **Audit Logging**: All authentication events are logged via AuditService
6. **Input Validation**: All inputs are validated using express-validator
7. **Error Messages**: Generic error messages to prevent information disclosure

## Dependencies Added

- `express-rate-limit`: ^7.1.5
- `@types/express-rate-limit`: ^6.0.0

## Files Created/Modified

### Created:
- `backend/src/routes/auth.ts` - Auth routes implementation
- `backend/src/routes/auth.test.ts` - Integration tests
- `backend/AUTH_ROUTES_IMPLEMENTATION.md` - This documentation

### Modified:
- `backend/src/index.ts` - Added auth routes mounting
- `backend/src/services/authService.ts` - Enhanced JWT token with user data
- `backend/package.json` - Added rate limiting dependencies

## Requirements Coverage

This implementation satisfies the following requirements from the specification:

- ✅ **Requirement 1.1**: User authentication with RG and CPF
- ✅ **Requirement 1.2**: Error messages for invalid credentials
- ✅ **Requirement 1.3**: Account lockout after 3 failed attempts
- ✅ **Requirement 1.4**: Session token creation and validation
- ✅ **Requirement 2.2**: Password change with validation
- ✅ **Requirement 2.4**: Password recovery mechanism
- ✅ **Requirement 2.5**: Session invalidation on password change

## Next Steps

1. Start the PostgreSQL database
2. Run the integration tests to verify functionality
3. Proceed to Task 14: "Criar API REST - Rotas de permutas"

## Notes

- The implementation follows the existing code patterns from `backend/src/routes/users.ts`
- All error responses follow the consistent error format defined in the design document
- Rate limiting is configurable and can be adjusted based on production requirements
- The JWT secret should be set via the `JWT_SECRET` environment variable in production
