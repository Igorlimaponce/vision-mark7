import { useState, useCallback, useEffect } from 'react';
import { 
  getOrganizations, 
  getOrganization, 
  getOrganizationUsers,
  updateOrganization
} from '../services/organizations';
import type { Organization, OrganizationFilters } from '../types/organization';
import type { User } from '../types/user';

interface UseOrganizationsOptions {
  filters?: OrganizationFilters;
  autoFetch?: boolean;
}

/**
 * Hook para listar organizações com suporte a filtros
 */
export const useOrganizations = ({
  filters = {},
  autoFetch = true
}: UseOrganizationsOptions = {}) => {
  // Estados
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [totalOrganizations, setTotalOrganizations] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const limit = filters.limit || 20;
  
  // Função para buscar organizações
  const fetchOrganizations = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    
    try {
      // Ajustar offset com base na página atual
      const adjustedFilters = {
        ...filters,
        offset: ((currentPage - 1) * limit)
      };
      
      const result = await getOrganizations(adjustedFilters);
      setOrganizations(result.items);
      setTotalOrganizations(result.total);
    } catch (err) {
      console.error('Erro ao buscar organizações:', err);
      setError(err instanceof Error ? err.message : 'Erro desconhecido ao buscar organizações');
    } finally {
      setIsLoading(false);
    }
  }, [filters, currentPage, limit]);
  
  // Buscar organizações quando as dependências mudarem
  useEffect(() => {
    if (autoFetch) {
      fetchOrganizations();
    }
  }, [fetchOrganizations, autoFetch]);
  
  // Função para mudar de página
  const changePage = useCallback((page: number) => {
    setCurrentPage(page);
  }, []);
  
  // Calcular número total de páginas
  const totalPages = Math.ceil(totalOrganizations / limit);
  
  return {
    organizations,
    totalOrganizations,
    isLoading,
    error,
    refetch: fetchOrganizations,
    currentPage,
    totalPages,
    changePage
  };
};

interface UseOrganizationDetailsOptions {
  organizationId: string;
  includeUsers?: boolean;
  autoFetch?: boolean;
}

/**
 * Hook para gerenciar os detalhes de uma organização específica
 */
export const useOrganizationDetails = ({
  organizationId,
  includeUsers = false,
  autoFetch = true
}: UseOrganizationDetailsOptions) => {
  const [organization, setOrganization] = useState<Organization | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingUsers, setIsLoadingUsers] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  // Função para carregar detalhes da organização
  const fetchOrganizationDetails = useCallback(async () => {
    if (!organizationId) return;
    
    setIsLoading(true);
    setError(null);
    
    try {
      const data = await getOrganization(organizationId);
      setOrganization(data);
      
      // Se includeUsers for true, buscar usuários da organização
      if (includeUsers) {
        setIsLoadingUsers(true);
        try {
          const usersData = await getOrganizationUsers(organizationId);
          setUsers(usersData);
        } catch (userErr) {
          console.error(`Erro ao buscar usuários da organização ${organizationId}:`, userErr);
        } finally {
          setIsLoadingUsers(false);
        }
      }
    } catch (err) {
      console.error(`Erro ao buscar organização ${organizationId}:`, err);
      setError(err instanceof Error ? err.message : `Erro ao buscar organização ${organizationId}`);
    } finally {
      setIsLoading(false);
    }
  }, [organizationId, includeUsers]);
  
  // Carregar organização quando o componente montar ou o ID mudar
  useEffect(() => {
    if (autoFetch && organizationId) {
      fetchOrganizationDetails();
    }
  }, [organizationId, autoFetch, fetchOrganizationDetails]);
  
  // Função para atualizar organização
  const updateOrganizationDetails = useCallback(async (data: Partial<Organization>) => {
    if (!organizationId || !organization) {
      setError("Organização não carregada");
      return null;
    }
    
    setIsLoading(true);
    
    try {
      const updatedOrg = await updateOrganization(organizationId, data);
      setOrganization(updatedOrg);
      return updatedOrg;
    } catch (err) {
      console.error(`Erro ao atualizar organização ${organizationId}:`, err);
      setError(err instanceof Error ? err.message : `Erro ao atualizar organização ${organizationId}`);
      return null;
    } finally {
      setIsLoading(false);
    }
  }, [organizationId, organization]);
  
  return {
    organization,
    users,
    isLoading: isLoading || isLoadingUsers,
    error,
    refresh: fetchOrganizationDetails,
    updateOrganization: updateOrganizationDetails
  };
};

export default useOrganizations;