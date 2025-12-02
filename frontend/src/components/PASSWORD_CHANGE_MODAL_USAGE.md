# PasswordChangeModal Component Usage

## Overview

The `PasswordChangeModal` component provides a modal dialog for changing user passwords with validation, strength indicators, and visual feedback. It supports both voluntary password changes and forced password changes (e.g., on first login).

## Requirements

- **2.1**: Force password change on first login
- **2.2**: Validate password strength (8+ characters with letters and numbers)
- **2.3**: Show password strength indicator

## Props

```typescript
interface PasswordChangeModalProps {
  isOpen: boolean;           // Controls modal visibility
  onClose: () => void;       // Callback when modal is closed
  isForced?: boolean;        // Force password change (prevents closing without success)
  onSuccess?: () => void;    // Callback when password change succeeds
}
```

## Features

### 1. Password Validation
- Minimum 8 characters
- Must contain letters
- Must contain numbers
- New password must be different from current password
- Password confirmation must match

### 2. Password Strength Indicator
- Visual progress bar showing password strength
- Labels: Muito fraca, Fraca, Média, Forte
- Color-coded: Red → Orange → Yellow → Green

### 3. Visual Feedback
- Show/hide password toggle for all fields
- Real-time validation errors
- Success message on completion
- Match indicator when passwords match

### 4. Forced Mode
- Cannot close modal without successful password change
- Shows warning message about first login
- No close button or cancel option
- Used for first-time login password changes

## Usage Examples

### Example 1: Voluntary Password Change

```tsx
import { useState } from 'react';
import { PasswordChangeModal } from '../components/PasswordChangeModal';

function UserProfile() {
  const [showModal, setShowModal] = useState(false);

  const handleSuccess = () => {
    console.log('Password changed successfully!');
    // User will be logged out automatically
  };

  return (
    <div>
      <button onClick={() => setShowModal(true)}>
        Change Password
      </button>

      <PasswordChangeModal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        isForced={false}
        onSuccess={handleSuccess}
      />
    </div>
  );
}
```

### Example 2: Forced Password Change (First Login)

```tsx
import { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { PasswordChangeModal } from '../components/PasswordChangeModal';

function LoginScreen() {
  const { user } = useAuth();
  const [showPasswordModal, setShowPasswordModal] = useState(false);

  useEffect(() => {
    // Show modal if first login
    if (user?.isFirstLogin) {
      setShowPasswordModal(true);
    }
  }, [user]);

  const handlePasswordChangeSuccess = () => {
    // User will be logged out and redirected to login
    console.log('Password changed, please login again');
  };

  return (
    <div>
      {/* Login form */}
      
      <PasswordChangeModal
        isOpen={showPasswordModal}
        onClose={() => setShowPasswordModal(false)}
        isForced={user?.isFirstLogin || false}
        onSuccess={handlePasswordChangeSuccess}
      />
    </div>
  );
}
```

### Example 3: From Settings Menu

```tsx
import { useState } from 'react';
import { PasswordChangeModal } from '../components/PasswordChangeModal';
import { Lock } from 'lucide-react';

function SettingsMenu() {
  const [showModal, setShowModal] = useState(false);

  return (
    <div className="settings-menu">
      <button
        onClick={() => setShowModal(true)}
        className="flex items-center gap-2 p-3 hover:bg-gray-100 rounded-lg"
      >
        <Lock className="w-5 h-5" />
        <span>Alterar Senha</span>
      </button>

      <PasswordChangeModal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        onSuccess={() => {
          setShowModal(false);
          // Show success toast or notification
        }}
      />
    </div>
  );
}
```

## Behavior

### Password Change Flow

1. User enters current password
2. User enters new password (validation occurs in real-time)
3. User confirms new password
4. On submit:
   - Validates all fields
   - Calls `changePassword` from AuthContext
   - Shows success message
   - Calls `onSuccess` callback
   - User is automatically logged out (Requirement 2.5)
   - User must login again with new password

### Forced Mode Behavior

When `isForced={true}`:
- Modal cannot be closed by clicking backdrop
- No close (X) button in header
- No cancel button
- User must successfully change password to proceed
- Shows warning message about first login requirement

### Error Handling

The modal handles various error scenarios:
- **401 Unauthorized**: Current password is incorrect
- **400 Bad Request**: Invalid data (e.g., password doesn't meet requirements)
- **Network errors**: Connection issues
- **Validation errors**: Client-side validation failures

## Styling

The modal uses TailwindCSS classes and includes:
- Backdrop with fade-in animation
- Slide-up animation for modal content
- Responsive design (max-width: 28rem)
- Maximum height with scroll (90vh)
- Color scheme matching the app (red theme)

## Accessibility

- Proper label associations with inputs
- Focus management (autofocus on first field)
- Keyboard navigation support
- ARIA attributes for screen readers
- Tab index management for toggle buttons

## Testing

The component includes comprehensive tests covering:
- Rendering behavior
- Form validation
- Password strength calculation
- Visual feedback
- Forced mode behavior
- Error handling
- User interactions

Run tests with:
```bash
npm test -- PasswordChangeModal.test.tsx --run
```

## Notes

- After successful password change, all user sessions are invalidated (Requirement 2.5)
- The modal automatically resets form state when closed
- Password strength is calculated based on length and character variety
- The component integrates with the AuthContext for authentication operations
