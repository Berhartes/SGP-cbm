/**
 * Example component demonstrating AuthContext usage
 * This file shows how to use authentication features in the application
 * 
 * This is for demonstration purposes and can be removed in production
 */

import React, { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';

export const AuthExample: React.FC = () => {
  const { user, isAuthenticated, isLoading, login, logout, changePassword } = useAuth();
  
  // Login form state
  const [rg, setRg] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  
  // Password change form state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [passwordSuccess, setPasswordSuccess] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    
    try {
      await login({ rg, password });
      // Login successful - user state will be updated automatically
    } catch (error) {
      setLoginError('Falha no login. Verifique suas credenciais.');
      console.error('Login error:', error);
    }
  };

  const handleLogout = async () => {
    try {
      await logout();
      // Logout successful - user will be cleared automatically
    } catch (error) {
      console.error('Logout error:', error);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError('');
    setPasswordSuccess(false);
    
    try {
      await changePassword({ currentPassword, newPassword });
      setPasswordSuccess(true);
      // User will be logged out automatically after password change
    } catch (error) {
      setPasswordError('Falha ao alterar senha. Verifique a senha atual.');
      console.error('Password change error:', error);
    }
  };

  if (isLoading) {
    return (
      <div className="p-8 max-w-md mx-auto">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Carregando...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="p-8 max-w-md mx-auto">
        <div className="bg-white rounded-lg shadow-md p-6">
          <h2 className="text-2xl font-bold mb-6 text-gray-900">Login</h2>
          
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label htmlFor="rg" className="block text-sm font-medium text-gray-700 mb-1">
                RG
              </label>
              <input
                id="rg"
                type="text"
                value={rg}
                onChange={(e) => setRg(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="Digite seu RG"
                required
              />
            </div>
            
            <div>
              <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-1">
                Senha
              </label>
              <input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="Digite sua senha"
                required
              />
            </div>
            
            {loginError && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-md">
                <p className="text-sm text-red-600">{loginError}</p>
              </div>
            )}
            
            <button
              type="submit"
              className="w-full bg-blue-600 text-white py-2 px-4 rounded-md hover:bg-blue-700 transition-colors"
            >
              Entrar
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="p-8 max-w-2xl mx-auto space-y-6">
      {/* User Info Card */}
      <div className="bg-white rounded-lg shadow-md p-6">
        <h2 className="text-2xl font-bold mb-4 text-gray-900">Informações do Usuário</h2>
        
        <div className="space-y-2">
          <p className="text-gray-700">
            <span className="font-semibold">Nome:</span> {user?.name}
          </p>
          <p className="text-gray-700">
            <span className="font-semibold">RG:</span> {user?.rg}
          </p>
          <p className="text-gray-700">
            <span className="font-semibold">Matrícula:</span> {user?.matricula}
          </p>
          <p className="text-gray-700">
            <span className="font-semibold">Ala:</span> {user?.ala}
          </p>
          <p className="text-gray-700">
            <span className="font-semibold">Perfil:</span>{' '}
            <span className={`px-2 py-1 rounded text-sm ${
              user?.role === 'superadmin' ? 'bg-purple-100 text-purple-800' :
              user?.role === 'admin' ? 'bg-blue-100 text-blue-800' :
              'bg-gray-100 text-gray-800'
            }`}>
              {user?.role}
            </span>
          </p>
          {user?.isFirstLogin && (
            <p className="text-yellow-600 font-semibold">
              ⚠️ Primeiro login - Altere sua senha
            </p>
          )}
        </div>
        
        <button
          onClick={handleLogout}
          className="mt-4 bg-red-600 text-white py-2 px-4 rounded-md hover:bg-red-700 transition-colors"
        >
          Sair
        </button>
      </div>

      {/* Password Change Card */}
      <div className="bg-white rounded-lg shadow-md p-6">
        <h2 className="text-2xl font-bold mb-4 text-gray-900">Alterar Senha</h2>
        
        <form onSubmit={handleChangePassword} className="space-y-4">
          <div>
            <label htmlFor="currentPassword" className="block text-sm font-medium text-gray-700 mb-1">
              Senha Atual
            </label>
            <input
              id="currentPassword"
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Digite sua senha atual"
              required
            />
          </div>
          
          <div>
            <label htmlFor="newPassword" className="block text-sm font-medium text-gray-700 mb-1">
              Nova Senha
            </label>
            <input
              id="newPassword"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Digite sua nova senha (mínimo 8 caracteres)"
              required
              minLength={8}
            />
            <p className="text-xs text-gray-500 mt-1">
              Mínimo 8 caracteres com letras e números
            </p>
          </div>
          
          {passwordError && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-md">
              <p className="text-sm text-red-600">{passwordError}</p>
            </div>
          )}
          
          {passwordSuccess && (
            <div className="p-3 bg-green-50 border border-green-200 rounded-md">
              <p className="text-sm text-green-600">
                Senha alterada com sucesso! Você será desconectado.
              </p>
            </div>
          )}
          
          <button
            type="submit"
            className="w-full bg-blue-600 text-white py-2 px-4 rounded-md hover:bg-blue-700 transition-colors"
          >
            Alterar Senha
          </button>
        </form>
        
        <div className="mt-4 p-3 bg-yellow-50 border border-yellow-200 rounded-md">
          <p className="text-sm text-yellow-800">
            ⚠️ Após alterar a senha, todas as sessões serão invalidadas e você precisará fazer login novamente.
          </p>
        </div>
      </div>

      {/* Role-based Content Examples */}
      <div className="bg-white rounded-lg shadow-md p-6">
        <h2 className="text-2xl font-bold mb-4 text-gray-900">Conteúdo Baseado em Perfil</h2>
        
        <div className="space-y-3">
          <div className="p-3 bg-gray-50 rounded-md">
            <p className="font-semibold text-gray-700">Todos os usuários veem isto</p>
          </div>
          
          {(user?.role === 'admin' || user?.role === 'superadmin') && (
            <div className="p-3 bg-blue-50 rounded-md">
              <p className="font-semibold text-blue-700">
                Apenas Administradores e Super Admins veem isto
              </p>
            </div>
          )}
          
          {user?.role === 'superadmin' && (
            <div className="p-3 bg-purple-50 rounded-md">
              <p className="font-semibold text-purple-700">
                Apenas Super Admins veem isto
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
