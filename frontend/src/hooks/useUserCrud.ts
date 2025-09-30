import { useState, useCallback } from 'react';
import api from '../services/api';
import type { UserCreate, UserUpdate } from '../types/user';

/**
 * Hook para operações CRUD de usuários
 */
export const useUserCrud = () => {
  // Estados locais
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /**
   * Obter lista de usuários
   */
  const getUsers = useCallback(async (
    filters?: { 
      organization_id?: string; 
      role?: string; 
      is_active?: boolean;
      query?: string;
      limit?: number;
      offset?: number; 
    }
  ) => {
    setIsLoading(true);
    setError(null);

    try {
      const response = await api.get('/users/', { params: filters });
      return response.data;
    } catch (err) {
      console.error('Erro ao buscar usuários:', err);
      setError(err instanceof Error ? err.message : 'Erro desconhecido ao buscar usuários');
      return { users: [], total: 0 };
    } finally {
      setIsLoading(false);
    }
  }, []);

  /**
   * Obter um usuário específico
   */
  const getUser = useCallback(async (userId: string) => {
    setIsLoading(true);
    setError(null);

    try {
      const response = await api.get(`/users/${userId}`);
      return response.data;
    } catch (err) {
      console.error(`Erro ao buscar usuário ${userId}:`, err);
      setError(err instanceof Error ? err.message : `Erro ao buscar usuário ${userId}`);
      return null;
    } finally {
      setIsLoading(false);
    }
  }, []);

  /**
   * Criar um novo usuário
   */
  const createUser = useCallback(async (userData: UserCreate) => {
    setIsLoading(true);
    setError(null);

    try {
      const response = await api.post('/users/', userData);
      return response.data;
    } catch (err) {
      console.error('Erro ao criar usuário:', err);
      setError(err instanceof Error ? err.message : 'Erro desconhecido ao criar usuário');
      return null;
    } finally {
      setIsLoading(false);
    }
  }, []);

  /**
   * Atualizar um usuário existente
   */
  const updateUser = useCallback(async (userId: string, userData: UserUpdate) => {
    setIsLoading(true);
    setError(null);

    try {
      const response = await api.put(`/users/${userId}`, userData);
      return response.data;
    } catch (err) {
      console.error(`Erro ao atualizar usuário ${userId}:`, err);
      setError(err instanceof Error ? err.message : `Erro ao atualizar usuário ${userId}`);
      return null;
    } finally {
      setIsLoading(false);
    }
  }, []);

  /**
   * Excluir um usuário
   */
  const deleteUser = useCallback(async (userId: string) => {
    setIsLoading(true);
    setError(null);

    try {
      await api.delete(`/users/${userId}`);
      return true;
    } catch (err) {
      console.error(`Erro ao excluir usuário ${userId}:`, err);
      setError(err instanceof Error ? err.message : `Erro ao excluir usuário ${userId}`);
      return false;
    } finally {
      setIsLoading(false);
    }
  }, []);

  /**
   * Alterar senha de um usuário
   */
  const changePassword = useCallback(async (
    userId: string, 
    currentPassword: string, 
    newPassword: string
  ) => {
    setIsLoading(true);
    setError(null);

    try {
      await api.post(`/users/${userId}/change-password`, {
        current_password: currentPassword,
        new_password: newPassword
      });
      return true;
    } catch (err) {
      console.error(`Erro ao alterar senha do usuário ${userId}:`, err);
      setError(err instanceof Error ? err.message : `Erro ao alterar senha do usuário ${userId}`);
      return false;
    } finally {
      setIsLoading(false);
    }
  }, []);

  return {
    // Estados
    isLoading,
    error,
    
    // Ações
    getUsers,
    getUser,
    createUser,
    updateUser,
    deleteUser,
    changePassword
  };
};

export default useUserCrud;