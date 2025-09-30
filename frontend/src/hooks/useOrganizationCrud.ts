import { useState, useCallback } from 'react';
import { 
  getOrganizations, 
  getOrganization, 
  createOrganization, 
  updateOrganization, 
  deleteOrganization, 
  getOrganizationUsers,
  addUserToOrganization,
  removeUserFromOrganization,
  updateOrganizationSettings
} from '../services/organizations';
import type { OrganizationCreate, OrganizationUpdate } from '../types/organization';

/**
 * Hook para operações CRUD de organizações
 */
export const useOrganizationCrud = () => {
  // Estados locais
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /**
   * Criar uma nova organização
   */
  const addOrganization = useCallback(async (organizationData: OrganizationCreate) => {
    setIsLoading(true);
    setError(null);

    try {
      const result = await createOrganization(organizationData);
      return result;
    } catch (err) {
      console.error('Erro ao criar organização:', err);
      setError(err instanceof Error ? err.message : 'Erro desconhecido ao criar organização');
      return null;
    } finally {
      setIsLoading(false);
    }
  }, []);

  /**
   * Atualizar uma organização existente
   */
  const editOrganization = useCallback(async (
    organizationId: string, 
    organizationData: OrganizationUpdate
  ) => {
    setIsLoading(true);
    setError(null);

    try {
      const result = await updateOrganization(organizationId, organizationData);
      return result;
    } catch (err) {
      console.error(`Erro ao atualizar organização ${organizationId}:`, err);
      setError(err instanceof Error ? err.message : `Erro ao atualizar organização ${organizationId}`);
      return null;
    } finally {
      setIsLoading(false);
    }
  }, []);

  /**
   * Excluir uma organização
   */
  const removeOrganization = useCallback(async (organizationId: string) => {
    setIsLoading(true);
    setError(null);

    try {
      await deleteOrganization(organizationId);
      return true;
    } catch (err) {
      console.error(`Erro ao excluir organização ${organizationId}:`, err);
      setError(err instanceof Error ? err.message : `Erro ao excluir organização ${organizationId}`);
      return false;
    } finally {
      setIsLoading(false);
    }
  }, []);

  /**
   * Obter usuários de uma organização
   */
  const getOrgUsers = useCallback(async (organizationId: string) => {
    setIsLoading(true);
    setError(null);

    try {
      const users = await getOrganizationUsers(organizationId);
      return users;
    } catch (err) {
      console.error(`Erro ao buscar usuários da organização ${organizationId}:`, err);
      setError(err instanceof Error ? err.message : `Erro ao buscar usuários da organização ${organizationId}`);
      return [];
    } finally {
      setIsLoading(false);
    }
  }, []);

  /**
   * Adicionar usuário a uma organização
   */
  const addUserToOrg = useCallback(async (
    organizationId: string, 
    userId: string, 
    role: 'admin' | 'operator' | 'viewer'
  ) => {
    setIsLoading(true);
    setError(null);

    try {
      await addUserToOrganization(organizationId, userId, role);
      return true;
    } catch (err) {
      console.error(`Erro ao adicionar usuário ${userId} à organização ${organizationId}:`, err);
      setError(
        err instanceof Error 
          ? err.message 
          : `Erro ao adicionar usuário à organização ${organizationId}`
      );
      return false;
    } finally {
      setIsLoading(false);
    }
  }, []);

  /**
   * Remover usuário de uma organização
   */
  const removeUserFromOrg = useCallback(async (organizationId: string, userId: string) => {
    setIsLoading(true);
    setError(null);

    try {
      await removeUserFromOrganization(organizationId, userId);
      return true;
    } catch (err) {
      console.error(`Erro ao remover usuário ${userId} da organização ${organizationId}:`, err);
      setError(
        err instanceof Error 
          ? err.message 
          : `Erro ao remover usuário da organização ${organizationId}`
      );
      return false;
    } finally {
      setIsLoading(false);
    }
  }, []);

  /**
   * Atualizar configurações de uma organização
   */
  const updateSettings = useCallback(async (
    organizationId: string,
    settings: OrganizationUpdate['settings']
  ) => {
    setIsLoading(true);
    setError(null);

    try {
      const result = await updateOrganizationSettings(organizationId, settings);
      return result;
    } catch (err) {
      console.error(`Erro ao atualizar configurações da organização ${organizationId}:`, err);
      setError(
        err instanceof Error 
          ? err.message 
          : `Erro ao atualizar configurações da organização ${organizationId}`
      );
      return null;
    } finally {
      setIsLoading(false);
    }
  }, []);

  return {
    // Estados
    isLoading,
    error,
    
    // Ações para organizações
    getOrganizations,
    getOrganization,
    createOrganization: addOrganization,
    updateOrganization: editOrganization,
    deleteOrganization: removeOrganization,
    
    // Ações para usuários da organização
    getOrganizationUsers: getOrgUsers,
    addUserToOrganization: addUserToOrg,
    removeUserFromOrganization: removeUserFromOrg,
    
    // Ações para configurações
    updateOrganizationSettings: updateSettings
  };
};

export default useOrganizationCrud;