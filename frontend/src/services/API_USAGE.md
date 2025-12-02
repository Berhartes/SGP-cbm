# API Service Usage Guide

This document provides examples of how to use the API service in the SGP Bombeiros frontend application.

## Overview

The API service is organized into logical modules:
- `authAPI` - Authentication endpoints
- `usersAPI` - User management endpoints
- `permutasAPI` - Permuta management endpoints
- `calendarAPI` - Calendar and scheduling endpoints
- `auditAPI` - Audit log endpoints
- `notificationsAPI` - Notification endpoints

## Authentication

### Login
```typescript
import { authAPI } from '../services/api';

const handleLogin = async (rg: string, password: string) => {
  try {
    const response = await authAPI.login({ rg, password });
    
    // Store token
    localStorage.setItem('auth_token', response.token);
    
    // Use user data
    console.log('Logged in as:', response.user.name);
    console.log('Role:', response.user.role);
    console.log('Ala:', response.user.ala);
    
    return response.user;
  } catch (error) {
    console.error('Login failed:', error);
    throw error;
  }
};
```

### Logout
```typescript
const handleLogout = async () => {
  try {
    await authAPI.logout();
    localStorage.removeItem('auth_token');
    window.location.href = '/login';
  } catch (error) {
    console.error('Logout failed:', error);
  }
};
```

### Change Password
```typescript
const handleChangePassword = async (currentPassword: string, newPassword: string) => {
  try {
    const response = await authAPI.changePassword({
      currentPassword,
      newPassword,
    });
    console.log(response.message);
  } catch (error) {
    console.error('Password change failed:', error);
    throw error;
  }
};
```

### Get Current User
```typescript
const getCurrentUser = async () => {
  try {
    const user = await authAPI.getCurrentUser();
    return user;
  } catch (error) {
    console.error('Failed to get current user:', error);
    throw error;
  }
};
```

## Users Management

### Get All Users (Admin Only)
```typescript
import { usersAPI } from '../services/api';

const loadUsers = async () => {
  try {
    const users = await usersAPI.getAllUsers();
    return users;
  } catch (error) {
    console.error('Failed to load users:', error);
    throw error;
  }
};
```

### Update User Role (Superadmin Only)
```typescript
const promoteToEscalante = async (userId: number) => {
  try {
    const updatedUser = await usersAPI.updateUserRole(userId, 'ADMIN');
    console.log('User promoted:', updatedUser.name);
    return updatedUser;
  } catch (error) {
    console.error('Failed to update role:', error);
    throw error;
  }
};
```

### Get Users by Ala
```typescript
const loadAlaUsers = async (ala: string) => {
  try {
    const users = await usersAPI.getUsersByAla(ala);
    return users;
  } catch (error) {
    console.error('Failed to load ala users:', error);
    throw error;
  }
};
```

## Permutas Management

### Create Permuta
```typescript
import { permutasAPI } from '../services/api';

const createPermuta = async () => {
  try {
    const permuta = await permutasAPI.createPermuta({
      dateOut: '2025-12-15',
      dateIn: '2025-12-15',
      permutaType: 'servico_24h',
      substituteId: 5, // Optional
    });
    console.log('Permuta created:', permuta.id);
    return permuta;
  } catch (error) {
    console.error('Failed to create permuta:', error);
    throw error;
  }
};
```

### List Permutas with Filters
```typescript
// Get my permutas
const getMyPermutas = async () => {
  try {
    const permutas = await permutasAPI.getPermutas({ scope: 'minhas' });
    return permutas;
  } catch (error) {
    console.error('Failed to load permutas:', error);
    throw error;
  }
};

// Get pending permutas (quadro geral)
const getPendingPermutas = async () => {
  try {
    const permutas = await permutasAPI.getPermutas({ scope: 'pendentes' });
    return permutas;
  } catch (error) {
    console.error('Failed to load pending permutas:', error);
    throw error;
  }
};

// Filter by month
const getPermutasByMonth = async (year: number, month: number) => {
  try {
    const permutas = await permutasAPI.getPermutas({ year, month });
    return permutas;
  } catch (error) {
    console.error('Failed to load permutas:', error);
    throw error;
  }
};
```

### Volunteer as Substitute
```typescript
const volunteerForPermuta = async (permutaId: number) => {
  try {
    const permuta = await permutasAPI.volunteerAsSubstitute(permutaId);
    console.log('Volunteered successfully');
    return permuta;
  } catch (error) {
    console.error('Failed to volunteer:', error);
    throw error;
  }
};
```

### Upload Signed Document
```typescript
const uploadSignedDoc = async (permutaId: number, file: File) => {
  try {
    const response = await permutasAPI.uploadSignedDocument(permutaId, file);
    console.log(response.message);
    console.log('Document URL:', response.documentUrl);
    return response;
  } catch (error) {
    console.error('Failed to upload document:', error);
    throw error;
  }
};
```

### Homologate Permuta (Escalante Only)
```typescript
const homologatePermuta = async (permutaId: number) => {
  try {
    const permuta = await permutasAPI.homologatePermuta(permutaId);
    console.log('Permuta homologated');
    return permuta;
  } catch (error) {
    console.error('Failed to homologate:', error);
    throw error;
  }
};
```

### Download Document
```typescript
const downloadPermutaDocument = async (permutaId: number) => {
  try {
    const blob = await permutasAPI.downloadDocument(permutaId);
    
    // Create download link
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `permuta_${permutaId}.pdf`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);
  } catch (error) {
    console.error('Failed to download document:', error);
    throw error;
  }
};
```

## Calendar Management

### Get Calendar Month
```typescript
import { calendarAPI } from '../services/api';

const loadCalendar = async (year: number, month: number) => {
  try {
    const calendar = await calendarAPI.getCalendarMonth(year, month);
    
    console.log('Month status:', calendar.monthStatus.status);
    console.log('Dates:', calendar.dates);
    
    return calendar;
  } catch (error) {
    console.error('Failed to load calendar:', error);
    throw error;
  }
};
```

### Lock/Unlock Month (Escalante Only)
```typescript
const lockMonth = async (year: number, month: number) => {
  try {
    const status = await calendarAPI.updateMonthStatus(year, month, 'locked');
    console.log('Month locked');
    return status;
  } catch (error) {
    console.error('Failed to lock month:', error);
    throw error;
  }
};

const unlockMonth = async (year: number, month: number) => {
  try {
    const status = await calendarAPI.updateMonthStatus(year, month, 'open');
    console.log('Month unlocked');
    return status;
  } catch (error) {
    console.error('Failed to unlock month:', error);
    throw error;
  }
};
```

### Get Ala for Date
```typescript
const getAlaForDate = async (date: string) => {
  try {
    const result = await calendarAPI.getAlaForDate(date);
    console.log(`Ala ${result.ala} on ${result.date}`);
    return result;
  } catch (error) {
    console.error('Failed to get ala:', error);
    throw error;
  }
};
```

## Notifications

### Get Notifications
```typescript
import { notificationsAPI } from '../services/api';

// Get all notifications
const loadNotifications = async () => {
  try {
    const response = await notificationsAPI.getNotifications();
    console.log('Unread count:', response.unreadCount);
    return response.notifications;
  } catch (error) {
    console.error('Failed to load notifications:', error);
    throw error;
  }
};

// Get only unread notifications
const loadUnreadNotifications = async () => {
  try {
    const response = await notificationsAPI.getNotifications(true);
    return response.notifications;
  } catch (error) {
    console.error('Failed to load notifications:', error);
    throw error;
  }
};
```

### Mark as Read
```typescript
const markNotificationRead = async (notificationId: number) => {
  try {
    const notification = await notificationsAPI.markAsRead(notificationId);
    console.log('Notification marked as read');
    return notification;
  } catch (error) {
    console.error('Failed to mark as read:', error);
    throw error;
  }
};
```

### Mark All as Read
```typescript
const markAllRead = async () => {
  try {
    const response = await notificationsAPI.markAllAsRead();
    console.log(`${response.count} notifications marked as read`);
    return response;
  } catch (error) {
    console.error('Failed to mark all as read:', error);
    throw error;
  }
};
```

## Audit Logs (Admin Only)

### Get Audit Logs
```typescript
import { auditAPI } from '../services/api';

const loadAuditLogs = async (page: number = 1) => {
  try {
    const response = await auditAPI.getAuditLogs({
      page,
      pageSize: 50,
    });
    
    console.log(`Page ${response.page} of ${response.totalPages}`);
    console.log(`Total logs: ${response.total}`);
    
    return response.logs;
  } catch (error) {
    console.error('Failed to load audit logs:', error);
    throw error;
  }
};

// Filter audit logs
const filterAuditLogs = async () => {
  try {
    const response = await auditAPI.getAuditLogs({
      actionType: 'LOGIN',
      startDate: new Date('2025-01-01'),
      endDate: new Date('2025-12-31'),
      page: 1,
      pageSize: 50,
    });
    
    return response.logs;
  } catch (error) {
    console.error('Failed to filter audit logs:', error);
    throw error;
  }
};
```

## Error Handling

All API calls should be wrapped in try-catch blocks. The API service automatically handles:

- **401 Unauthorized**: Clears token and redirects to login
- **403 Forbidden**: Logs error (user doesn't have permission)
- **404 Not Found**: Logs error (resource not found)
- **500 Server Error**: Logs error (server error)

Example with proper error handling:
```typescript
const handleApiCall = async () => {
  try {
    const result = await permutasAPI.getPermutas();
    return result;
  } catch (error) {
    if (axios.isAxiosError(error)) {
      if (error.response) {
        // Server responded with error
        console.error('Status:', error.response.status);
        console.error('Data:', error.response.data);
      } else if (error.request) {
        // Request made but no response
        console.error('Network error');
      }
    }
    throw error;
  }
};
```

## Using with React Query

The API service works great with React Query for caching and state management:

```typescript
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { permutasAPI } from '../services/api';

// Query
const usePermutas = (filters?: PermutaFilters) => {
  return useQuery({
    queryKey: ['permutas', filters],
    queryFn: () => permutasAPI.getPermutas(filters),
  });
};

// Mutation
const useCreatePermuta = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: permutasAPI.createPermuta,
    onSuccess: () => {
      // Invalidate and refetch
      queryClient.invalidateQueries({ queryKey: ['permutas'] });
    },
  });
};

// Usage in component
const MyComponent = () => {
  const { data: permutas, isLoading } = usePermutas({ scope: 'minhas' });
  const createMutation = useCreatePermuta();
  
  const handleCreate = () => {
    createMutation.mutate({
      dateOut: '2025-12-15',
      dateIn: '2025-12-15',
      permutaType: 'servico_24h',
    });
  };
  
  if (isLoading) return <div>Loading...</div>;
  
  return (
    <div>
      {permutas?.map(p => <div key={p.id}>{p.id}</div>)}
      <button onClick={handleCreate}>Create</button>
    </div>
  );
};
```

## Token Management

The API service automatically:
- Adds JWT token to all requests via request interceptor
- Stores token in localStorage after login
- Removes token and redirects to login on 401 errors

To manually manage tokens:
```typescript
// Store token after login
localStorage.setItem('auth_token', token);

// Remove token on logout
localStorage.removeItem('auth_token');

// Get current token
const token = localStorage.getItem('auth_token');
```
