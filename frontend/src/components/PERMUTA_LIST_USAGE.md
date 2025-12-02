# PermutaList Component Usage

## Overview

The `PermutaList` component displays a list of permutas (service exchanges) with comprehensive filtering, status badges, action buttons, and pagination. It supports two main views: "Minhas Permutas" (My Permutas) and "Quadro Geral" (General Board).

## Requirements

- **7.1**: Display pending permutas in Quadro Geral
- **11.3**: Filter "Minhas Permutas" by user involvement
- **11.4**: Filter by date and month
- **11.5**: Show clear filter indicators
- **16.4**: Display action indicators for permutas requiring user attention

## Features

### 1. Dual View Modes

- **Minhas Permutas**: Shows only permutas where the user is requester or substitute
- **Quadro Geral**: Shows only permutas with status "Pendente de Substituto"

### 2. Advanced Filtering

- Filter by specific date
- Filter by month
- Filter by status
- Clear active filters indicator
- One-click filter reset

### 3. Status Badges

Color-coded badges for each permuta status:
- **Yellow**: Pendente de Substituto
- **Blue**: Aguardando Assinatura Solicitante
- **Purple**: Aguardando Assinatura Substituto
- **Orange**: Aguardando Homologação
- **Green**: Homologado
- **Red**: Cancelado

### 4. Action Buttons

Context-aware action buttons based on user role and permuta status:
- **Voluntariar**: Available in Quadro Geral for pending permutas
- **Assinar**: Available when user needs to sign
- **Homologar**: Available for escalantes when permuta awaits homologation
- **Download PDF**: Available when document exists

### 5. Action Indicators

Permutas requiring user action are highlighted with:
- Orange border
- Orange background
- "Ação Necessária" badge

### 6. Expandable Details

Click to expand and view:
- Complete permuta history
- Actor names and timestamps
- Action descriptions

### 7. Pagination

- 10 items per page
- Previous/Next navigation
- Current page indicator

## Basic Usage

```tsx
import { PermutaList } from '../components/PermutaList';

function PermutasPage() {
  return (
    <div className="container mx-auto p-4">
      <h1 className="text-2xl font-bold mb-4">Permutas</h1>
      <PermutaList />
    </div>
  );
}
```

## With Initial Filters

```tsx
import { PermutaList } from '../components/PermutaList';

function QuadroGeralPage() {
  return (
    <PermutaList 
      initialFilters={{ scope: 'geral' }}
    />
  );
}
```

## With Refresh Callback

```tsx
import { PermutaList } from '../components/PermutaList';
import { useState } from 'react';

function PermutasPage() {
  const [refreshKey, setRefreshKey] = useState(0);

  const handleRefresh = () => {
    setRefreshKey(prev => prev + 1);
    // Additional refresh logic
  };

  return (
    <PermutaList 
      key={refreshKey}
      onRefresh={handleRefresh}
    />
  );
}
```

## Props

### PermutaListProps

| Prop | Type | Required | Default | Description |
|------|------|----------|---------|-------------|
| `onRefresh` | `() => void` | No | - | Callback function called after successful actions |
| `initialFilters` | `Partial<FilterOptions>` | No | `{ scope: 'minhas' }` | Initial filter state |

### FilterOptions

```typescript
interface FilterOptions {
  scope: 'minhas' | 'geral';
  date?: string;
  month?: string;
  status?: PermutaStatus;
}
```

## User Interactions

### Switching Views

Users can toggle between "Minhas Permutas" and "Quadro Geral" using the buttons at the top of the list.

### Applying Filters

1. Click the "Filtros" button to show/hide the filter panel
2. Select desired filters (date, month, status)
3. Filters are applied automatically
4. Active filters are indicated below the filter panel
5. Click "Limpar filtros" to reset all filters

### Taking Actions

1. **Volunteering**: Click "Voluntariar" button on pending permutas in Quadro Geral
2. **Signing**: Click "Assinar" button when signature is required
3. **Homologating**: Click "Homologar" button (escalantes only) to approve permutas
4. **Downloading**: Click "PDF" button to download the permuta document

### Viewing History

1. Click the expand button (chevron down) on any permuta card
2. View complete history with timestamps and actors
3. Click again to collapse

## Styling

The component uses Tailwind CSS classes and follows the application's design system:

- Responsive design (mobile-first)
- Smooth animations (fadeIn)
- Consistent spacing and colors
- Accessible color contrast
- Clear visual hierarchy

## Accessibility

- Semantic HTML structure
- ARIA labels for icon buttons
- Keyboard navigation support
- Screen reader friendly
- Color-blind safe status indicators

## Performance

- Pagination limits rendered items
- Efficient filtering with useMemo
- Optimized re-renders
- Lazy loading of permuta details

## Error Handling

- Loading states with spinner
- Error messages with retry option
- Empty states with helpful messages
- Network error handling

## Testing

The component includes comprehensive property-based tests:

- **Property 33**: "Minhas Permutas" filters by involvement
- **Property 17**: Quadro geral shows only pending permutas

Run tests with:
```bash
npm test -- PermutaList.test.tsx
```

## Integration Example

```tsx
import { PermutaList } from '../components/PermutaList';
import { CalendarView } from '../components/CalendarView';
import { useState } from 'react';

function PermutasScreen() {
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <div>
        <h2 className="text-xl font-bold mb-4">Calendário</h2>
        <CalendarView 
          onSelectDate={setSelectedDate}
        />
      </div>
      <div>
        <h2 className="text-xl font-bold mb-4">Permutas</h2>
        <PermutaList 
          key={refreshKey}
          initialFilters={
            selectedDate 
              ? { scope: 'minhas', date: selectedDate.toISOString().split('T')[0] }
              : { scope: 'minhas' }
          }
          onRefresh={() => setRefreshKey(prev => prev + 1)}
        />
      </div>
    </div>
  );
}
```

## Notes

- The component requires authentication context (useAuth hook)
- API calls are made through the permutasAPI service
- Dates are formatted in Brazilian Portuguese (pt-BR)
- The component handles all permuta statuses defined in the system
- Action buttons are conditionally rendered based on user role and permuta status
