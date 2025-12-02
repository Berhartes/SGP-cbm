/**
 * Protected Route Component
 * Handles authentication and role-based access control for routes
 * Requirements: 1.4, 1.5
 */

import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

interface ProtectedRouteProps {
  children: React.ReactNode;
  requiredRole?: 'superadmin' | 'admin' | 'user';
  requireAdmin?: boolean; // Shorthand for admin or superadmin
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  children,
  requiredRole,
  requireAdmin = false,
}) => {
  const { user, isLoading, isAuthenticated } = useAuth();
  const location = useLocation();

  // Show loading state while checking authentication
  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Carregando...</p>
        </div>
      </div>
    );
  }

  // Redirect to login if not authenticated
  if (!isAuthenticated || !user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // Check role-based access
  if (requiredRole) {
    // Exact role match required
    if (user.role !== requiredRole) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-gray-100">
          <div className="text-center max-w-md p-8 bg-white rounded-lg shadow-md">
            <h2 className="text-2xl font-bold text-red-600 mb-4">Acesso Negado</h2>
            <p className="text-gray-600 mb-4">
              Você não tem permissão para acessar esta página.
            </p>
            <p className="text-sm text-gray-500">
              Permissão necessária: {requiredRole}
            </p>
          </div>
        </div>
      );
    }
  }

  // Check admin access (admin or superadmin)
  if (requireAdmin) {
    const isAdmin = user.role === 'admin' || user.role === 'superadmin';
    
    if (!isAdmin) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-gray-100">
          <div className="text-center max-w-md p-8 bg-white rounded-lg shadow-md">
            <h2 className="text-2xl font-bold text-red-600 mb-4">Acesso Negado</h2>
            <p className="text-gray-600 mb-4">
              Esta página é restrita a administradores.
            </p>
            <p className="text-sm text-gray-500">
              Seu perfil: {user.role}
            </p>
          </div>
        </div>
      );
    }
  }

  // User is authenticated and has required permissions
  return <>{children}</>;
};

/**
 * Higher-order component version for class components or alternative usage
 */
export const withAuth = <P extends object>(
  Component: React.ComponentType<P>,
  options?: {
    requiredRole?: 'superadmin' | 'admin' | 'user';
    requireAdmin?: boolean;
  }
) => {
  return (props: P) => (
    <ProtectedRoute
      requiredRole={options?.requiredRole}
      requireAdmin={options?.requireAdmin}
    >
      <Component {...props} />
    </ProtectedRoute>
  );
};
