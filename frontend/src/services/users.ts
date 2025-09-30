import api from './api';
import type { User, UserFilters } from '../types/user';

// Buscar todos os usuários
export const getUsers = async (
  filters?: UserFilters
): Promise<{ users: User[]; total: number }> => {
  const response = await api.get('/users/', { params: filters });
  return response.data;
};

// Buscar um usuário específico
export const getUserById = async (userId: string): Promise<User> => {
  const response = await api.get(`/users/${userId}`);
  return response.data;
};

// Criar um novo usuário
export const createUser = async (userData: Omit<User, 'id'>): Promise<User> => {
  const response = await api.post('/users/', userData);
  return response.data;
};

// Atualizar um usuário existente
export const updateUser = async (userId: string, userData: Partial<User>): Promise<User> => {
  const response = await api.put(`/users/${userId}`, userData);
  return response.data;
};

// Desativar um usuário (soft delete)
export const deactivateUser = async (userId: string): Promise<void> => {
  await api.delete(`/users/${userId}`);
};

// Obter o usuário atual
export const getCurrentUser = async (): Promise<User> => {
  const response = await api.get('/auth/me');
  return response.data;
};

// Alterar senha do usuário
export const changePassword = async (
  oldPassword: string,
  newPassword: string
): Promise<void> => {
  await api.post('/auth/reset-password', {
    old_password: oldPassword,
    new_password: newPassword
  });
};