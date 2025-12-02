# Calendar Routes Implementation Summary

## Overview
Implemented REST API routes for calendar management in the SGP Bombeiros system. The routes provide functionality for viewing calendar data, managing month lock status, calculating ala assignments, and retrieving user service dates.

## Implemented Routes

### 1. GET /api/calendar/:year/:month
**Purpose:** Get month status and dates with ala information  
**Requirements:** 10.1, 15.1  
**Authentication:** Required  
**Authorization:** All authenticated users  

**Response:**
```json
{
  "monthStatus": {
    "year": 2025,
    "month": 12,
    "status": "open" | "locked",
    "lockedBy": 123,
    "lockedAt": "2025-12-01T10:00:00Z"
  },
  "dates": [
    {
      "date": "2025-12-01",
      "ala": 1,
      "dayOfWeek": 0
    }
  ]
}
```

**Features:**
- Returns month lock status (open/locked)
- Provides all dates in the month with ala assignments
- Includes day of week for each date
- Validates year (2020-2100) and month (1-12) parameters

### 2. PUT /api/calendar/:year/:month/status
**Purpose:** Lock or unlock a month (escalante only)  
**Requirements:** 10.2, 10.3  
**Authentication:** Required  
**Authorization:** ADMIN or SUPERADMIN only  

**Request Body:**
```json
{
  "status": "open" | "locked"
}
```

**Response:**
```json
{
  "year": 2025,
  "month": 12,
  "status": "locked",
  "lockedBy": 123,
  "lockedAt": "2025-12-01T10:00:00Z"
}
```

**Features:**
- Allows escalantes to lock/unlock months
- Creates audit log entry for status changes (Requirement 10.4)
- Validates status value
- Records which escalante made the change and when

### 3. GET /api/calendar/ala/:date
**Purpose:** Calculate which ala is on duty for a specific date  
**Requirements:** 15.1  
**Authentication:** Required  
**Authorization:** All authenticated users  

**Response:**
```json
{
  "date": "2025-11-28",
  "ala": 4
}
```

**Features:**
- Uses reference date (Nov 28, 2025 = Ala 4) and 4-day cycle
- Supports dates before and after reference date
- Validates date format (YYYY-MM-DD)
- Returns ala number (1-4)

### 4. GET /api/calendar/user/:userId/dates
**Purpose:** Get all service dates for a user within a date range  
**Requirements:** 15.1  
**Authentication:** Required  
**Authorization:** Users can view their own dates; admins can view any user's dates  

**Query Parameters:**
- `startDate`: Start date (YYYY-MM-DD)
- `endDate`: End date (YYYY-MM-DD)

**Response:**
```json
{
  "userId": 123,
  "startDate": "2025-11-01",
  "endDate": "2025-11-30",
  "dates": [
    "2025-11-01",
    "2025-11-05",
    "2025-11-09"
  ]
}
```

**Features:**
- Returns all dates where user's ala is on duty
- Supports Expediente users (includes both weekdays and 24h services)
- Validates date range (start must be before end)
- Enforces access control (users can only see their own dates unless admin)

## Integration

### Route Registration
Routes are registered in `backend/src/index.ts`:
```typescript
import calendarRoutes from './routes/calendar';
app.use('/api/calendar', calendarRoutes);
```

### Dependencies
- **CalendarService:** Provides business logic for ala calculation, month status, and date management
- **Authentication Middleware:** Validates JWT tokens
- **Authorization Middleware:** Enforces role-based access control
- **Express Validator:** Validates request parameters and body

## Error Handling

All routes implement consistent error handling:

1. **Validation Errors (400):**
   - Invalid year/month parameters
   - Invalid date format
   - Missing required query parameters
   - Invalid date range

2. **Authentication Errors (401):**
   - Missing token
   - Invalid token
   - Expired token

3. **Authorization Errors (403):**
   - Non-admin trying to lock/unlock month
   - User trying to view another user's dates

4. **Server Errors (500):**
   - Database connection issues
   - Unexpected errors

Error responses follow the standard format:
```json
{
  "error": {
    "code": "ERROR_CODE",
    "message": "User-friendly message",
    "details": [],
    "timestamp": "2025-12-01T10:00:00Z"
  }
}
```

## Testing

Comprehensive integration tests are provided in `backend/src/routes/calendar.test.ts`:

### Test Coverage
- ✅ GET /api/calendar/:year/:month (5 tests)
  - Returns month status and dates for authenticated user
  - Rejects request without authentication
  - Validates year parameter
  - Validates month parameter
  - Returns locked status when month is locked

- ✅ PUT /api/calendar/:year/:month/status (5 tests)
  - Allows admin to lock a month
  - Allows admin to unlock a month
  - Rejects non-admin users
  - Validates status value
  - Rejects request without authentication

- ✅ GET /api/calendar/ala/:date (6 tests)
  - Calculates ala for specific date (reference date)
  - Calculates ala for dates after reference
  - Calculates ala for dates before reference
  - Validates date format
  - Rejects invalid date
  - Rejects request without authentication

- ✅ GET /api/calendar/user/:userId/dates (7 tests)
  - Returns service dates for user
  - Allows admin to view other users' dates
  - Rejects non-admin users viewing other users' dates
  - Requires startDate and endDate
  - Validates date range
  - Rejects invalid dates
  - Rejects request without authentication

**Total: 23 integration tests**

### Running Tests
```bash
cd backend
npm test -- calendar.test.ts --run
```

**Note:** Tests require a running PostgreSQL database. Ensure the database is started before running tests.

## Security Considerations

1. **Authentication:** All routes require valid JWT token
2. **Authorization:** Month status changes restricted to admins
3. **Input Validation:** All parameters validated before processing
4. **Access Control:** Users can only view their own service dates (unless admin)
5. **Audit Logging:** Month status changes are logged for accountability

## Requirements Validation

✅ **Requirement 10.1:** Month status retrieval implemented  
✅ **Requirement 10.2:** Month locking/unlocking implemented (admin only)  
✅ **Requirement 10.3:** Month status affects permuta creation (enforced in service layer)  
✅ **Requirement 15.1:** Ala calculation for dates implemented  

## Files Created/Modified

### Created:
- `backend/src/routes/calendar.ts` - Calendar route handlers
- `backend/src/routes/calendar.test.ts` - Integration tests
- `backend/CALENDAR_ROUTES_IMPLEMENTATION.md` - This documentation

### Modified:
- `backend/src/index.ts` - Added calendar route registration

## Next Steps

1. **Start Database:** Ensure PostgreSQL is running to execute tests
2. **Run Tests:** Verify all integration tests pass
3. **Frontend Integration:** Connect frontend calendar components to these endpoints
4. **Performance Testing:** Test with large date ranges
5. **Documentation:** Update API documentation (Swagger/OpenAPI)

## Notes

- The calendar service already implements the core business logic
- Routes provide a thin REST API layer over the service
- All date calculations use the reference date (Nov 28, 2025 = Ala 4)
- Expediente users have special handling for their work schedule
- Month locking prevents non-admin users from creating permutas in locked months
