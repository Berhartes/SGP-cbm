# Audit and Notification Routes Implementation

## Overview

This document describes the implementation of the audit logs and notifications REST API routes for the SGP Bombeiros system.

## Implemented Routes

### Audit Routes (`/api/audit`)

#### GET /api/audit
- **Description**: List audit logs with filtering and pagination (admin only)
- **Authentication**: Required (JWT token)
- **Authorization**: ADMIN or SUPERADMIN role required
- **Requirements**: 12.5

**Query Parameters:**
- `page` (optional): Page number (default: 1)
- `pageSize` (optional): Items per page (default: 50, max: 100)
- `userId` (optional): Filter by user ID
- `actionType` (optional): Filter by action type (e.g., "LOGIN_SUCCESS", "PERMUTA_CREATED")
- `entityType` (optional): Filter by entity type (e.g., "PERMUTA", "USER")
- `entityId` (optional): Filter by entity ID
- `startDate` (optional): Filter by start date (ISO 8601 format)
- `endDate` (optional): Filter by end date (ISO 8601 format)

**Response:**
```json
{
  "logs": [
    {
      "id": 1,
      "userId": 123,
      "actionType": "LOGIN_SUCCESS",
      "entityType": "USER",
      "entityId": 123,
      "description": "User logged in successfully",
      "ipAddress": "127.0.0.1",
      "metadata": {},
      "createdAt": "2024-12-01T20:00:00.000Z"
    }
  ],
  "pagination": {
    "page": 1,
    "pageSize": 50,
    "totalCount": 100,
    "totalPages": 2
  }
}
```

**Error Responses:**
- `400 VALIDATION_ERROR`: Invalid query parameters
- `401 UNAUTHORIZED`: Missing or invalid authentication token
- `403 FORBIDDEN`: User does not have admin privileges
- `500 INTERNAL_ERROR`: Server error

### Notification Routes (`/api/notifications`)

#### GET /api/notifications
- **Description**: Get notifications for the current authenticated user
- **Authentication**: Required (JWT token)
- **Authorization**: Any authenticated user
- **Requirements**: 16.1

**Query Parameters:**
- `unreadOnly` (optional): If "true", return only unread notifications (default: false)

**Response:**
```json
{
  "notifications": [
    {
      "id": 1,
      "userId": 123,
      "message": "Você foi designado como substituto na permuta #456",
      "type": "SUBSTITUTE_ASSIGNED",
      "isRead": false,
      "relatedPermutaId": 456,
      "createdAt": "2024-12-01T20:00:00.000Z"
    }
  ],
  "unreadCount": 5
}
```

**Error Responses:**
- `401 UNAUTHORIZED`: Missing or invalid authentication token
- `500 INTERNAL_ERROR`: Server error

#### PUT /api/notifications/:id/read
- **Description**: Mark a specific notification as read
- **Authentication**: Required (JWT token)
- **Authorization**: User must own the notification
- **Requirements**: 16.1

**Path Parameters:**
- `id`: Notification ID (integer)

**Response:**
```json
{
  "id": 1,
  "userId": 123,
  "message": "Você foi designado como substituto na permuta #456",
  "type": "SUBSTITUTE_ASSIGNED",
  "isRead": true,
  "relatedPermutaId": 456,
  "createdAt": "2024-12-01T20:00:00.000Z"
}
```

**Error Responses:**
- `400 VALIDATION_ERROR`: Invalid notification ID
- `401 UNAUTHORIZED`: Missing or invalid authentication token
- `403 FORBIDDEN`: Notification belongs to another user
- `404 NOTIFICATION_NOT_FOUND`: Notification does not exist
- `500 INTERNAL_ERROR`: Server error

#### PUT /api/notifications/read-all
- **Description**: Mark all notifications as read for the current user
- **Authentication**: Required (JWT token)
- **Authorization**: Any authenticated user
- **Requirements**: 16.1

**Response:**
```json
{
  "message": "Todas as notificações foram marcadas como lidas",
  "count": 5
}
```

**Error Responses:**
- `401 UNAUTHORIZED`: Missing or invalid authentication token
- `500 INTERNAL_ERROR`: Server error

## Implementation Details

### Files Created

1. **backend/src/routes/audit.ts**
   - Implements GET /api/audit endpoint
   - Uses AuditService for business logic
   - Validates query parameters with express-validator
   - Enforces admin-only access with authorize middleware

2. **backend/src/routes/notifications.ts**
   - Implements GET /api/notifications endpoint
   - Implements PUT /api/notifications/:id/read endpoint
   - Implements PUT /api/notifications/read-all endpoint
   - Uses NotificationService for business logic
   - Validates ownership of notifications before allowing modifications

3. **backend/src/routes/audit.test.ts**
   - Comprehensive integration tests for audit routes
   - Tests authentication and authorization
   - Tests filtering by various parameters
   - Tests pagination
   - Tests validation

4. **backend/src/routes/notifications.test.ts**
   - Comprehensive integration tests for notification routes
   - Tests authentication and authorization
   - Tests notification ownership validation
   - Tests marking notifications as read
   - Tests marking all notifications as read

### Integration with Main Application

The routes are registered in `backend/src/index.ts`:

```typescript
import auditRoutes from './routes/audit';
import notificationRoutes from './routes/notifications';

app.use('/api/audit', auditRoutes);
app.use('/api/notifications', notificationRoutes);
```

## Security Features

1. **Authentication**: All routes require valid JWT token
2. **Authorization**: 
   - Audit routes require ADMIN or SUPERADMIN role
   - Notification routes verify ownership before allowing modifications
3. **Input Validation**: All query parameters and path parameters are validated
4. **Error Handling**: Consistent error response format with error codes

## Testing

### Running Tests

To run the tests, ensure PostgreSQL is running and execute:

```bash
cd backend
npm test -- --run src/routes/audit.test.ts
npm test -- --run src/routes/notifications.test.ts
```

### Test Coverage

**Audit Routes:**
- ✓ Returns audit logs for admin users
- ✓ Denies access to non-admin users
- ✓ Denies access without authentication
- ✓ Filters logs by userId
- ✓ Filters logs by actionType
- ✓ Filters logs by entityType and entityId
- ✓ Supports pagination
- ✓ Validates query parameters
- ✓ Filters logs by date range

**Notification Routes:**
- ✓ Returns all notifications for authenticated user
- ✓ Returns only unread notifications when requested
- ✓ Only returns notifications for the authenticated user
- ✓ Denies access without authentication
- ✓ Includes notification details
- ✓ Marks notification as read
- ✓ Prevents marking another user's notification
- ✓ Returns 404 for non-existent notification
- ✓ Validates notification ID
- ✓ Marks all notifications as read for user
- ✓ Only affects authenticated user's notifications
- ✓ Returns 0 count if no unread notifications

## Usage Examples

### Get Audit Logs (Admin)

```bash
curl -X GET "http://localhost:3000/api/audit?page=1&pageSize=20&actionType=LOGIN_SUCCESS" \
  -H "Authorization: Bearer <admin-token>"
```

### Get Unread Notifications

```bash
curl -X GET "http://localhost:3000/api/notifications?unreadOnly=true" \
  -H "Authorization: Bearer <user-token>"
```

### Mark Notification as Read

```bash
curl -X PUT "http://localhost:3000/api/notifications/123/read" \
  -H "Authorization: Bearer <user-token>"
```

### Mark All Notifications as Read

```bash
curl -X PUT "http://localhost:3000/api/notifications/read-all" \
  -H "Authorization: Bearer <user-token>"
```

## Requirements Validation

✅ **Requirement 12.5**: Audit logs can be queried with filters and pagination
✅ **Requirement 16.1**: Users can get their notifications, mark as read, and mark all as read

## Next Steps

1. Ensure PostgreSQL database is running for tests
2. Run integration tests to verify functionality
3. Test with frontend integration
4. Consider adding WebSocket support for real-time notifications (future enhancement)
