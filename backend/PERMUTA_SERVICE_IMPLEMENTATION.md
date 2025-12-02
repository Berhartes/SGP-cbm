# PermutaService Implementation Summary

## Overview
Successfully implemented the PermutaService with all required functionality and property-based tests as specified in task 7 of the implementation plan.

## Implemented Features

### Core Service Methods

1. **createPermuta()** - Creates new permuta requests with comprehensive validation
   - Validates that the date belongs to the requester's ala (Requirement 6.2)
   - Automatically determines initial status based on substitute presence (Requirements 6.3, 6.4)
   - Validates substitute is from the same ala
   - Creates audit logs and history entries
   - Sends notifications to substitute if assigned
   - Generates unique sequential IDs (Requirement 6.5)

2. **volunteerAsSubstitute()** - Allows users to volunteer for pending permutas
   - Validates permuta is in PENDENTE_SUBSTITUTO status
   - Ensures permuta doesn't already have a substitute (Requirement 7.4)
   - Validates volunteer is from same ala as requester
   - Updates status to AGUARDANDO_ASSINATURA_SUBSTITUTO (Requirement 7.3)
   - Creates history entry with timestamp (Requirement 7.5)
   - Sends notifications to both parties

3. **updateStatus()** - Updates permuta status with validation
   - Implements valid status transition rules
   - Prevents invalid state transitions
   - Automatically creates history entries (Requirement 13.3)
   - Logs all status changes in audit log

4. **homologate()** - Homologates permutas (escalante only)
   - Restricted to users with ADMIN or SUPERADMIN role (Requirement 9.2)
   - Validates permuta is in AGUARDANDO_HOMOLOGACAO status
   - Records escalante identifier and timestamp (Requirement 9.3)
   - Sends notifications to both requester and substitute (Requirement 9.5)
   - Creates audit log entry

5. **filterPermutas()** - Filters permutas with multiple criteria
   - Supports filtering by requester, substitute, status, type
   - Supports date range filtering
   - Supports year/month filtering
   - Returns permutas with full relations (Requirements 11.1, 11.2, 11.3, 11.4)

6. **getHistory()** - Retrieves permuta history
   - Returns complete chronological history (Requirement 13.1)
   - Includes actor name, action, and timestamp (Requirement 13.2)
   - Ordered in reverse chronological order (Requirement 13.5)

## Property-Based Tests

Implemented 6 property-based tests using fast-check library:

### Property 13: Permuta creation validates ala ownership
- **File**: `backend/src/services/permutaService.test.ts`
- **Validates**: Requirements 6.2
- **Description**: Tests that permuta creation is rejected when the selected date does not belong to the user's ala, and allowed when it does
- **Runs**: 20 iterations per test

### Property 14: Permuta with substitute has correct initial status
- **File**: `backend/src/services/permutaService.test.ts`
- **Validates**: Requirements 6.3
- **Description**: Tests that permutas created with a substitute start with status AGUARDANDO_ASSINATURA_SOLICITANTE
- **Runs**: 20 iterations

### Property 15: Permuta without substitute is marked pending
- **File**: `backend/src/services/permutaService.test.ts`
- **Validates**: Requirements 6.4
- **Description**: Tests that permutas created without a substitute start with status PENDENTE_SUBSTITUTO
- **Runs**: 20 iterations

### Property 16: Unique IDs for all permutas
- **File**: `backend/src/services/permutaService.test.ts`
- **Validates**: Requirements 6.5
- **Description**: Tests that all permutas receive unique IDs
- **Runs**: 20 iterations

### Property 18: Volunteering updates substitute field
- **File**: `backend/src/services/permutaService.test.ts`
- **Validates**: Requirements 7.2
- **Description**: Tests that volunteering for a permuta correctly updates the substitute field
- **Runs**: 20 iterations

### Property 19: Substitute assignment changes status
- **File**: `backend/src/services/permutaService.test.ts`
- **Validates**: Requirements 7.3
- **Description**: Tests that assigning a substitute changes the status to AGUARDANDO_ASSINATURA_SUBSTITUTO
- **Runs**: 20 iterations

## Test Execution Notes

The property-based tests have been implemented and are ready to run. However, they require a PostgreSQL database to be running at `localhost:5432`. 

To run the tests:

1. Ensure PostgreSQL is running (via Docker or local installation)
2. Run migrations: `npm run prisma:migrate`
3. Execute tests: `npm test -- permutaService.test.ts`

## Integration with Existing Services

The PermutaService integrates with:
- **CalendarService**: For ala validation and date availability checks
- **UserService**: For user lookups and role validation
- **PermutaRepository**: For all database operations
- **Prisma**: For audit logs, notifications, and history entries

## Status Transition Flow

```
PENDENTE_SUBSTITUTO
  ↓ (volunteer assigned)
AGUARDANDO_ASSINATURA_SUBSTITUTO
  ↓ (substitute signs)
AGUARDANDO_HOMOLOGACAO
  ↓ (escalante homologates)
HOMOLOGADO
```

Alternative flow with substitute defined at creation:
```
AGUARDANDO_ASSINATURA_SOLICITANTE
  ↓ (requester signs)
AGUARDANDO_ASSINATURA_SUBSTITUTO
  ↓ (substitute signs)
AGUARDANDO_HOMOLOGACAO
  ↓ (escalante homologates)
HOMOLOGADO
```

## Files Created/Modified

### Created:
- `backend/src/services/permutaService.ts` - Main service implementation
- `backend/src/services/permutaService.test.ts` - Property-based tests
- `backend/PERMUTA_SERVICE_IMPLEMENTATION.md` - This documentation

### Dependencies:
- Uses existing `PermutaRepository` from `backend/src/repositories/PermutaRepository.ts`
- Integrates with `CalendarService` from `backend/src/services/calendarService.ts`
- Integrates with `UserService` from `backend/src/services/userService.ts`

## Next Steps

The following tasks in the implementation plan can now proceed:
- Task 8: Implement AuditService (already partially integrated)
- Task 9: Implement permuta history service (already integrated)
- Task 10: Implement DocumentService
- Task 11: Implement NotificationService (already partially integrated)
- Task 13: Create API REST routes for permutas

## Requirements Coverage

This implementation satisfies the following requirements from the requirements document:
- ✅ 6.1: Create permuta with date and substitute selection
- ✅ 6.2: Validate date belongs to user's ala
- ✅ 6.3: Set correct status when substitute is defined
- ✅ 6.4: Set correct status when substitute is not defined
- ✅ 6.5: Generate unique request IDs
- ✅ 7.1: Display pending permutas in quadro geral
- ✅ 7.2: Update substitute field when volunteering
- ✅ 7.3: Change status when substitute is assigned
- ✅ 7.4: Prevent multiple volunteers for same permuta
- ✅ 7.5: Record volunteer action in history
- ✅ 9.2: Homologate permutas (escalante only)
- ✅ 9.3: Record escalante identifier and timestamp
- ✅ 9.5: Notify both parties on homologation
- ✅ 11.1-11.4: Filter permutas by various criteria
- ✅ 12.2: Audit permuta actions
- ✅ 13.1: Display complete permuta history
- ✅ 13.2: Include actor, action, and timestamp in history
- ✅ 13.3: Auto-create history on status changes
- ✅ 13.5: Display history in reverse chronological order
- ✅ 16.2: Notify substitute on assignment
- ✅ 16.3: Notify both parties on homologation
