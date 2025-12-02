# SignatureFlow Component Usage

## Overview

The `SignatureFlow` component implements a 3-step wizard for the digital signature process of permuta documents. It guides users through downloading the PDF, signing it with Gov.br Assinador, and uploading the signed document.

**Requirements:** 8.1, 8.3, 8.4

## Features

- **Step 1: Download PDF** - Download the permuta document for signing
- **Step 2: Gov.br Assinador** - Instructions and link to digital signature service
- **Step 3: Upload Signed Document** - Upload and validate the signed document
- **File Validation** - Validates file type (PDF, P7S) and size (max 10MB)
- **Progress Indicator** - Visual progress through the 3 steps
- **Success Feedback** - Shows success message before completing

## Props

```typescript
interface SignatureFlowProps {
  permuta: Permuta;        // The permuta to sign
  onComplete: () => void;  // Called when signature process completes
  onCancel: () => void;    // Called when user cancels the flow
}
```

## Usage Example

```tsx
import { SignatureFlow } from '../components';
import type { Permuta } from '../types';

function PermutaDetail() {
  const [showSignatureFlow, setShowSignatureFlow] = useState(false);
  const [permuta, setPermuta] = useState<Permuta | null>(null);

  const handleSignClick = (permutaToSign: Permuta) => {
    setPermuta(permutaToSign);
    setShowSignatureFlow(true);
  };

  const handleSignatureComplete = () => {
    setShowSignatureFlow(false);
    // Refresh permuta data
    fetchPermutas();
  };

  const handleSignatureCancel = () => {
    setShowSignatureFlow(false);
  };

  return (
    <div>
      {/* Your permuta display */}
      <button onClick={() => handleSignClick(permuta)}>
        Assinar Documento
      </button>

      {/* Signature Flow Modal */}
      {showSignatureFlow && permuta && (
        <SignatureFlow
          permuta={permuta}
          onComplete={handleSignatureComplete}
          onCancel={handleSignatureCancel}
        />
      )}
    </div>
  );
}
```

## Integration with PermutaList

The component is already integrated into `PermutaList`:

```tsx
// In PermutaList.tsx
const [signatureFlowPermuta, setSignatureFlowPermuta] = useState<Permuta | null>(null);

// Sign button click handler
<button onClick={() => setSignatureFlowPermuta(permuta)}>
  Assinar
</button>

// Render SignatureFlow modal
{signatureFlowPermuta && (
  <SignatureFlow
    permuta={signatureFlowPermuta}
    onComplete={() => {
      setSignatureFlowPermuta(null);
      fetchPermutas();
      if (onRefresh) onRefresh();
    }}
    onCancel={() => setSignatureFlowPermuta(null)}
  />
)}
```

## Step-by-Step Flow

### Step 1: Download PDF

- Displays permuta information (ID, requester, substitute)
- Provides "Baixar PDF" button to download the document
- Uses `permutasAPI.downloadDocument()` to fetch the PDF
- User can proceed to next step after downloading

### Step 2: Gov.br Assinador

- Shows instructions for using the Gov.br digital signature service
- Provides "Abrir Assinador Gov.br" button that opens https://assinador.iti.br/
- Lists step-by-step instructions for signing the document
- User can navigate back or proceed to upload step

### Step 3: Upload Signed Document

- Provides file upload area with drag-and-drop support
- Validates file format (PDF or P7S only)
- Validates file size (maximum 10MB)
- Shows selected file information
- Displays validation errors if file is invalid
- Uploads document using `permutasAPI.uploadSignedDocument()`
- Shows success message before calling `onComplete()`

## File Validation

The component validates uploaded files according to Requirements 8.3:

```typescript
// Accepted file types
const ALLOWED_FILE_TYPES = [
  'application/pdf',
  'application/pkcs7-signature',
  'application/x-pkcs7-signature'
];

// Accepted file extensions (fallback)
const ALLOWED_EXTENSIONS = ['.pdf', '.p7s'];

// Maximum file size
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
```

### Validation Rules

1. **File Size:** Must be ≤ 10MB
2. **File Type:** Must be PDF or P7S (PKCS7 signature)
3. **File Extension:** Must end with .pdf or .p7s (fallback check)

## Error Handling

The component handles various error scenarios:

- **Download Errors:** Shows alert if PDF download fails
- **Validation Errors:** Displays inline error messages for invalid files
- **Upload Errors:** Shows error message from API response
- **Network Errors:** Handles API failures gracefully

## Visual Feedback

- **Loading States:** Shows spinner during download and upload operations
- **Progress Indicator:** Visual step indicator at the top (1, 2, 3)
- **Success Animation:** Green checkmark and fade-in animation on success
- **Disabled States:** Buttons are disabled during operations
- **File Info Display:** Shows selected file name and size

## Accessibility

- Proper button labels and ARIA attributes
- Keyboard navigation support
- Focus management between steps
- Clear error messages
- Visual indicators for current step

## Styling

The component uses TailwindCSS classes for styling:

- **Modal:** Fixed overlay with centered content
- **Steps:** Color-coded indicators (blue for current, green for completed)
- **Buttons:** Consistent styling with hover states
- **File Upload:** Dashed border with hover effect
- **Alerts:** Color-coded for errors (red) and success (green)

## API Integration

The component uses the following API methods:

```typescript
// Download PDF document
await permutasAPI.downloadDocument(permutaId);

// Upload signed document
await permutasAPI.uploadSignedDocument(permutaId, file);
```

## Testing

The component includes comprehensive tests covering:

- Rendering all three steps
- Navigation between steps
- PDF download functionality
- Opening Gov.br Assinador
- File validation (type and size)
- Successful document upload
- Error handling
- Cancel functionality

Run tests with:
```bash
npm test -- SignatureFlow.test.tsx
```

## Notes

- The component is a modal that overlays the entire screen
- Users cannot interact with the background while the modal is open
- The modal can be closed by clicking the X button or pressing ESC (if implemented)
- After successful upload, there's a 1.5-second delay before calling `onComplete()` to show the success message
- The Gov.br Assinador link opens in a new tab/window

## Future Enhancements

Potential improvements for future versions:

1. Add ESC key handler to close modal
2. Implement drag-and-drop file upload
3. Add file preview before upload
4. Support multiple file formats
5. Add progress bar for large file uploads
6. Implement retry mechanism for failed uploads
7. Add signature verification status display
