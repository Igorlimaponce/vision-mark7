import api from './api';
import type { 
  Organization,
  OrganizationCreate,
  OrganizationUpdate,
  OrganizationFilters,
  OrganizationStats,
  OrganizationWithUsers
} from '../types/organization';
import type { PaginatedResponse } from '../types/common';
import type { User } from '../types/user';

/**
 * Buscar todas as organizações com suporte a filtros e paginação
 */
export const getOrganizations = async (
  filters?: OrganizationFilters
): Promise<PaginatedResponse<Organization>> => {
  const response = await api.get('/organizations/', { params: filters });
  return response.data;
};

/**
 * Buscar uma organização específica por ID
 */
export const getOrganization = async (organizationId: string): Promise<Organization> => {
  const response = await api.get(`/organizations/${organizationId}`);
  return response.data;
};

/**
 * Buscar estatísticas de organizações
 */
export const getOrganizationStats = async (): Promise<OrganizationStats> => {
  const response = await api.get('/organizations/stats');
  return response.data;
};

/**
 * Criar uma nova organização
 */
export const createOrganization = async (
  organizationData: OrganizationCreate
): Promise<Organization> => {
  const response = await api.post('/organizations/', organizationData);
  return response.data;
};

/**
 * Atualizar uma organização existente
 */
export const updateOrganization = async (
  organizationId: string,
  organizationData: OrganizationUpdate
): Promise<Organization> => {
  const response = await api.put(`/organizations/${organizationId}`, organizationData);
  return response.data;
};

/**
 * Excluir uma organização
 */
export const deleteOrganization = async (organizationId: string): Promise<void> => {
  await api.delete(`/organizations/${organizationId}`);
};

/**
 * Buscar usuários de uma organização
 */
export const getOrganizationUsers = async (
  organizationId: string
): Promise<User[]> => {
  const response = await api.get(`/organizations/${organizationId}/users`);
  return response.data;
};

/**
 * Adicionar um usuário a uma organização
 */
export const addUserToOrganization = async (
  organizationId: string,
  userId: string,
  role: 'admin' | 'operator' | 'viewer'
): Promise<void> => {
  await api.post(`/organizations/${organizationId}/users`, { user_id: userId, role });
};

/**
 * Remover um usuário de uma organização
 */
export const removeUserFromOrganization = async (
  organizationId: string,
  userId: string
): Promise<void> => {
  await api.delete(`/organizations/${organizationId}/users/${userId}`);
};

/**
 * Atualizar as configurações de uma organização
 */
export const updateOrganizationSettings = async (
  organizationId: string,
  settings: OrganizationUpdate['settings']
): Promise<Organization> => {
  const response = await api.put(`/organizations/${organizationId}/settings`, { settings });
  return response.data;
};

/**
 * Buscar dados de uso de uma organização
 */
export const getOrganizationUsage = async (
  organizationId: string
): Promise<{
  devices_count: number;
  users_count: number;
  pipelines_count: number;
  storage_used_gb: number;
  events_count: number;
  limits: {
    max_devices: number;
    max_users: number;
    max_pipelines: number;
    max_storage_gb: number;
  }
}> => {
  const response = await api.get(`/organizations/${organizationId}/usage`);
  return response.data;
};