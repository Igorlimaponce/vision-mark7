import { useState, useCallback, useEffect } from 'react';
import { getDevices } from '../services/devices';
import type { Device } from '../types';

interface UseDevicesOptions {
  status?: string;
  query?: string;
  limit?: number;
  page?: number;
  organizationId?: string;
  autoFetch?: boolean;
}

/**
 * Hook personalizado para buscar e gerenciar dispositivos
 */
export const useDevices = ({
  status,
  query,
  limit = 20,
  page = 1,
  organizationId,
  autoFetch = true
}: UseDevicesOptions = {}) => {
  // Estados
  const [devices, setDevices] = useState<Device[]>([]);
  const [total, setTotal] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [currentPage, setCurrentPage] = useState(page);
  
  // Calcular número total de páginas
  const totalPages = Math.ceil(total / limit);
  
  // Função para buscar dispositivos
  const fetchDevices = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    
    try {
      // Calcular offset com base na página atual
      const offset = (currentPage - 1) * limit;
      
      // Preparar filtros
      const filters = {
        status,
        query,
        limit,
        offset,
        organization_id: organizationId
      };
      
      // Buscar dispositivos
      const result = await getDevices(filters);
      
      setDevices(result.devices);
      setTotal(result.total);
    } catch (err) {
      console.error('Erro ao buscar dispositivos:', err);
      setError(err instanceof Error ? err : new Error('Erro desconhecido ao buscar dispositivos'));
    } finally {
      setIsLoading(false);
    }
  }, [status, query, limit, currentPage, organizationId]);
  
  // Buscar dispositivos quando as dependências mudarem
  useEffect(() => {
    if (autoFetch) {
      fetchDevices();
    }
  }, [fetchDevices, autoFetch]);
  
  // Função para mudar de página
  const changePage = useCallback((newPage: number) => {
    setCurrentPage(newPage);
  }, []);
  
  return {
    devices,
    total,
    isLoading,
    error,
    refetch: fetchDevices,
    totalPages,
    currentPage,
    changePage
  };
};

export default useDevices;