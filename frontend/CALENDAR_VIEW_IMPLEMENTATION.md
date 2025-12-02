# CalendarView Component Implementation

## Overview

The CalendarView component is a comprehensive calendar interface for the SGP Bombeiros system that displays monthly service schedules with ala rotation, supports month locking/unlocking for escalantes, and provides both grid and list view modes.

## Requirements Implemented

- **10.1**: Display month status and dates with ala rotation
- **10.2**: Lock/unlock months (escalante only)
- **15.3**: Non-escalante users see only their ala dates
- **15.4**: Escalantes see all alas
- **16.1**: Visual indicators for actionable items
- **17.4**: Responsive design with grid and list views
- **19.2**: Expediente users see both weekday work and 24h services

## Features

### 1. Calendar Display
- **Monthly Grid View**: 7x6 grid showing all days of the month
- **List View**: Scrollable list of dates with detailed information
- **Current Date Highlighting**: Blue ring indicator for today's date
- **Selected Date**: Purple ring indicator for user-selected dates

### 2. Ala Rotation Algorithm
- **Reference Date**: November 28, 2025 = Ala 4
- **4-Day Cycle**: Alas rotate every 4 days (1 → 2 → 3 → 4 → 1...)
- **Deterministic**: Same date always returns same ala
- **Handles Past Dates**: Correctly calculates alas for dates before reference

### 3. Role-Based Visibility

#### Non-Escalante Users (Property 41)
- See only dates belonging to their assigned ala
- Dates from other alas are filtered out
- Expediente users see weekday work days (Mon-Fri)

#### Escalantes (Property 42)
- See all alas by default
- Can filter by specific ala using dropdown
- Can view expediente schedule separately
- Full calendar visibility regardless of assigned ala

### 4. Month Management (Escalante Only)
- **Lock Month**: Prevents non-admin users from creating permutas
- **Unlock Month**: Allows all users to create permutas
- **Visual Status**: Lock/Unlock icon with status text
- **Toggle Button**: One-click lock/unlock functionality

### 5. Expediente Support
- **Weekday Work**: Monday-Friday highlighted in indigo
- **24h Services**: Monthly duty days highlighted in purple
- **Type Differentiation**: Clear visual distinction between work types
- **Configurable**: Supports 3-4 weekdays and 1-2 services per month

### 6. View Modes
- **Grid Mode**: Traditional calendar grid (7 columns × 6 rows)
- **List Mode**: Chronological list of dates with full details
- **Toggle**: Easy switching between modes with icon buttons

### 7. Ala Filtering (Escalante Only)
- Filter by Ala 1, 2, 3, 4, or Expediente
- "All Alas" option to see complete schedule
- Dropdown selector with clear labels

## Component Props

```typescript
interface CalendarViewProps {
  onSelectDate?: (date: Date) => void;  // Callback when user clicks a date
  selectedDate?: Date | null;            // Currently selected date
}
```

## Color Scheme

### Ala Colors
- **Ala 1**: Blue (`bg-blue-100`, `border-blue-300`)
- **Ala 2**: Green (`bg-green-100`, `border-green-300`)
- **Ala 3**: Yellow (`bg-yellow-100`, `border-yellow-300`)
- **Ala 4**: Red (`bg-red-100`, `border-red-300`)

### Expediente Colors
- **Weekday Work**: Indigo (`bg-indigo-100`, `border-indigo-300`)
- **24h Service**: Purple (`bg-purple-100`, `border-purple-300`)

### Status Indicators
- **Today**: Blue ring (`ring-2 ring-blue-500`)
- **Selected**: Purple ring (`ring-2 ring-purple-500`)
- **Locked Month**: Red lock icon
- **Open Month**: Green unlock icon

## Usage Example

```tsx
import { CalendarView } from '../components/CalendarView';
import { useState } from 'react';

function CalendarScreen() {
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);

  const handleDateSelect = (date: Date) => {
    setSelectedDate(date);
    // Open permuta creation modal or show permutas for this date
  };

  return (
    <div className="p-6">
      <h1 className="text-3xl font-bold mb-6">Escala de Serviço</h1>
      <CalendarView 
        onSelectDate={handleDateSelect}
        selectedDate={selectedDate}
      />
    </div>
  );
}
```

## API Integration

The component integrates with the following API endpoints:

### GET /api/calendar/:year/:month
Fetches month status and calendar data
```typescript
{
  monthStatus: {
    year: 2025,
    month: 12,
    status: 'open' | 'locked',
    lockedBy?: number,
    lockedAt?: Date
  },
  dates: Array<{
    date: string,
    ala: number,
    dayOfWeek: number
  }>
}
```

### PUT /api/calendar/:year/:month/status
Updates month lock status (escalante only)
```typescript
{
  status: 'open' | 'locked'
}
```

## Property-Based Tests

### Property 41: User Calendar Shows Only Their Ala
**Validates**: Requirements 15.3

For any non-escalante user with ala assignment 1-4, the calendar should only highlight dates where their ala is on duty. Dates from other alas should be filtered out.

**Test Coverage**: 100 random combinations of user alas and dates

### Property 42: Escalante Calendar Shows All Alas
**Validates**: Requirements 15.4

For any escalante (admin or superadmin), the calendar should display all four alas without restriction, regardless of which ala they are assigned to.

**Test Coverage**: 100 random combinations of escalante roles and dates

### Additional Properties Tested
1. **Ala Calculation is Deterministic**: Same date always returns same ala
2. **Ala Rotation Follows 4-Day Cycle**: Ala repeats every 4 days
3. **Reference Date Validation**: Nov 28, 2025 is correctly Ala 4
4. **Expediente Weekday Recognition**: Mon-Fri are identified as work days
5. **Non-Escalante Restriction**: Regular users cannot see other alas

## Accessibility

- **Keyboard Navigation**: All interactive elements are keyboard accessible
- **ARIA Labels**: Buttons have descriptive aria-labels
- **Focus Indicators**: Clear focus states for keyboard users
- **Screen Reader Support**: Semantic HTML structure

## Responsive Design

### Desktop (≥768px)
- Full grid view with 7 columns
- All controls visible in header
- Legend displayed in 4 columns

### Mobile (<768px)
- Compact grid with smaller cells
- List view recommended for better UX
- Legend in 2 columns
- Bottom navigation for controls

## Performance Considerations

1. **Memoization**: Calendar days calculated with `useMemo`
2. **Filtered Days**: Computed once per render with `useMemo`
3. **Efficient Re-renders**: Only updates when date or user changes
4. **Lazy Loading**: Month data fetched on demand

## Future Enhancements

1. **Permuta Indicators**: Show dots/badges for dates with permutas
2. **Multi-Month View**: Display 3 months at once
3. **Date Range Selection**: Select start and end dates
4. **Export Calendar**: Download as PDF or iCal
5. **Keyboard Shortcuts**: Arrow keys for navigation
6. **Touch Gestures**: Swipe to change months on mobile
7. **Expediente Service Scheduling**: Direct scheduling from calendar

## Testing

Run the property-based tests:
```bash
npm test CalendarView.test.tsx
```

All 7 tests should pass with 100 iterations each:
- ✓ Property 41: non-escalante users see only their ala dates
- ✓ Property 42: escalantes see all alas without restriction
- ✓ Property: ala calculation is deterministic
- ✓ Property: ala rotation follows 4-day cycle
- ✓ Property: reference date is correctly set to Ala 4
- ✓ Property: expediente users see weekday work days
- ✓ Property: non-escalante users cannot see dates from other alas

## Dependencies

- **React 18+**: Core framework
- **Lucide React**: Icons (ChevronLeft, ChevronRight, Lock, Unlock, etc.)
- **TailwindCSS**: Styling
- **Axios**: API requests
- **fast-check**: Property-based testing

## Files Created

1. `frontend/src/components/CalendarView.tsx` - Main component
2. `frontend/src/components/CalendarView.test.tsx` - Property-based tests
3. `frontend/src/pages/CalendarScreen.tsx` - Example usage page
4. `frontend/CALENDAR_VIEW_IMPLEMENTATION.md` - This documentation

## Conclusion

The CalendarView component successfully implements all required features for calendar display and management in the SGP Bombeiros system. It provides role-based visibility, month locking, multiple view modes, and full support for both regular alas and expediente schedules. The implementation is backed by comprehensive property-based tests ensuring correctness across all user roles and date ranges.
