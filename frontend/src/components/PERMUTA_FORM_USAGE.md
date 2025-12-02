# PermutaForm Component Usage Guide

## Overview

The `PermutaForm` component is a comprehensive form for creating new permuta (service exchange) requests in the SGP Bombeiros system. It provides a user-friendly interface with validation, preview functionality, and support for both regular and Expediente users.

## Requirements Implemented

- **6.1**: Create permuta request with date selection
- **6.3**: Support for permutas with defined substitute
- **6.4**: Support for permutas without substitute (pending)
- **19.3**: Expediente-specific permuta type selection (expediente/serviço 24h)

## Features

### Core Functionality
- ✅ Date selection with validation
- ✅ Substitute selection from same ala
- ✅ "Define later" option for pending permutas
- ✅ Expediente-specific permuta type selection
- ✅ Real-time form validation
- ✅ Preview before submission
- ✅ Success/error feedback
- ✅ Ala validation (ensures date belongs to user's ala)

### Validation Rules
1. **Date Validation**: Ensures dateIn is after dateOut
2. **Ala Validation**: Verifies selected date belongs to user's ala (Requirements 6.2)
3. **Substitute Validation**: 
   - Required unless "define later" is checked
   - Must be from the same ala as the requester
4. **Expediente Type**: For Expediente users, must select between expediente or serviço 24h

## Props

```typescript
interface PermutaFormProps {
  selectedDate: Date;        // The date selected from the calendar
  onClose: () => void;       // Callback when form is closed
  onSuccess?: () => void;    // Optional callback on successful submission
}
```

## Usage Example

### Basic Usage in CalendarScreen

```typescript
import React, { useState } from 'react';
import { CalendarView, PermutaForm } from '../components';

export const CalendarScreen: React.FC = () => {
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [showPermutaForm, setShowPermutaForm] = useState(false);

  const handleDateSelect = (date: Date) => {
    setSelectedDate(date);
  };

  const handleCreatePermuta = () => {
    if (selectedDate) {
      setShowPermutaForm(true);
    }
  };

  const handleCloseForm = () => {
    setShowPermutaForm(false);
  };

  const handleFormSuccess = () => {
    // Refresh calendar or show success message
    setSelectedDate(null);
    setShowPermutaForm(false);
  };

  return (
    <div>
      <CalendarView 
        onSelectDate={handleDateSelect}
        selectedDate={selectedDate}
      />

      {selectedDate && (
        <button onClick={handleCreatePermuta}>
          Criar Permuta
        </button>
      )}

      {showPermutaForm && selectedDate && (
        <PermutaForm
          selectedDate={selectedDate}
          onClose={handleCloseForm}
          onSuccess={handleFormSuccess}
        />
      )}
    </div>
  );
};
```

## User Flow

### For Regular Ala Users (Ala 1-4)

1. User selects a date from the calendar
2. Form opens with pre-filled date information
3. User can:
   - Adjust dateOut and dateIn
   - Select a substitute from dropdown (filtered by same ala)
   - OR check "Define later" to create pending permuta
4. User clicks "Visualizar Resumo" to preview
5. User submits the form
6. Success message appears and form closes after 1.5 seconds

### For Expediente Users

1. User selects a date from the calendar
2. Form opens with additional permuta type selection
3. User selects between:
   - **Expediente**: Regular weekday work
   - **Serviço 24h**: Monthly 24-hour service
4. Rest of the flow is the same as regular users

## Form States

### Initial State
- DateOut: Pre-filled with selected date
- DateIn: Pre-filled with next day
- PermutaType: 'servico_24h' (default)
- Substitute: None selected
- DefineSubstituteLater: false

### Loading States
- **isLoadingSubstitutes**: Shows "Carregando substitutos..." while fetching
- **isSubmitting**: Disables submit button and shows "Criando..."

### Success State
- Shows green success message
- Automatically closes after 1.5 seconds
- Calls onSuccess callback

### Error States
- **Validation Errors**: Shown inline below each field
- **General Errors**: Shown at top of form in red alert box
- **API Errors**: Extracted from response and displayed

## Validation Messages

### Date Validation
- "A data de entrada deve ser posterior à data de saída"

### Ala Validation
- "A data selecionada pertence à Ala X, mas você está na Ala Y"

### Substitute Validation
- "Selecione um substituto ou marque 'Definir depois'"
- "O substituto deve ser da mesma ala"

### General Errors
- "Erro ao carregar lista de substitutos"
- "Erro ao criar permuta. Tente novamente."

## API Integration

### Endpoints Used

1. **GET /api/calendar/ala/:date**
   - Fetches ala for selected date
   - Used for validation

2. **GET /api/users/ala/:ala**
   - Fetches available substitutes
   - Filters out current user

3. **POST /api/permutas**
   - Creates the permuta
   - Payload:
     ```typescript
     {
       dateOut: string;        // ISO date format
       dateIn: string;         // ISO date format
       permutaType: PermutaType;
       substituteId?: number;  // Optional if defineSubstituteLater
     }
     ```

## Status Determination

The form automatically determines the initial status based on substitute selection:

- **With Substitute**: "Aguardando Assinatura Solicitante" (Requirements 6.3)
- **Without Substitute**: "Pendente de Substituto" (Requirements 6.4)

## Styling

The component uses TailwindCSS with a consistent color scheme:

- **Primary**: Blue (buttons, highlights)
- **Success**: Green (success messages)
- **Error**: Red (error messages, validation)
- **Info**: Blue (information boxes)
- **Warning**: Yellow (warnings)

### Responsive Design
- Modal is centered and responsive
- Max width: 2xl (672px)
- Max height: 90vh with scroll
- Padding: 4 (1rem) on mobile

## Accessibility

- ✅ Proper label associations with `htmlFor`
- ✅ ARIA labels for icon buttons
- ✅ Keyboard navigation support
- ✅ Focus management
- ✅ Screen reader friendly error messages

## Testing

The component includes comprehensive unit tests covering:

- ✅ Form rendering
- ✅ Date information display
- ✅ Substitute loading and selection
- ✅ "Define later" functionality
- ✅ Date validation
- ✅ Preview functionality
- ✅ Form submission (with and without substitute)
- ✅ Error handling
- ✅ Close functionality

Run tests with:
```bash
npm test -- PermutaForm.test.tsx
```

## Future Enhancements

Potential improvements for future versions:

1. **Date Range Validation**: Check against month lock status
2. **Substitute Availability**: Show substitute's current schedule
3. **Conflict Detection**: Warn if substitute already has a permuta
4. **Draft Saving**: Save form state for later completion
5. **Bulk Creation**: Create multiple permutas at once
6. **Template Support**: Save frequently used permuta patterns

## Troubleshooting

### Substitutes Not Loading
- Check network tab for API errors
- Verify user has correct ala assignment
- Ensure backend is running and accessible

### Validation Errors
- Ensure dates are in correct format
- Check that selected date belongs to user's ala
- Verify substitute is from same ala

### Form Not Submitting
- Check browser console for errors
- Verify all required fields are filled
- Ensure API endpoint is accessible

## Related Components

- **CalendarView**: Provides date selection
- **CalendarScreen**: Integrates form with calendar
- **PermutaList**: Displays created permutas

## Related Requirements

- **Requirement 6**: Permuta creation workflow
- **Requirement 19**: Expediente-specific functionality
- **Property 13**: Ala validation
- **Property 14**: Status with substitute
- **Property 15**: Status without substitute
- **Property 57**: Expediente permuta type specification
