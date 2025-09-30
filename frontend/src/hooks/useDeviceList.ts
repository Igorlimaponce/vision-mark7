import { useCallback, useEffect } from 'react';
import { useDevicesStore } from '../store/devicesStore';
import { getDevices } from '../services/devices';

interface UseDeviceListOptions {
  autoFetch?: boolean;
  refreshInterval?: number | null; // em milissegundos
}

/**
 * Hook para listar dispositivos com suporte a filtros e paginação
 */
export const useDeviceList = ({
  autoFetch = true,
  refreshInterval = null
}: UseDeviceListOptions = {}) => {
  // Obter estado e métodos do store
  const {
    devices,
    totalDevices,
    isLoading,
    error,
    filters,
    setDevices,
    setTotalDevices,
    setLoading,
    setError,
    setPage
  } = useDevicesStore();
  
  // Transformar filtros do store para o formato da API
  const apiFilters = useCallback(() => ({
    status: filters.status || undefined,
    query: filters.query || undefined,
    limit: filters.limit,
    offset: (filters.page - 1) * filters.limit
  }), [filters]);
  
  // Função para buscar dispositivos
  const fetchDevices = useCallback(async () => {
    setLoading(true);
    
    try {
      const result = await getDevices(apiFilters());
      setDevices(result.devices);
      setTotalDevices(result.total);
      setError(null);
    } catch (err) {
      console.error('Erro ao buscar dispositivos:', err);
      setError(err instanceof Error ? err.message : 'Erro desconhecido ao buscar dispositivos');
    } finally {
      setLoading(false);
    }
  }, [apiFilters, setDevices, setError, setLoading, setTotalDevices]);
  
  // Buscar dispositivos quando as dependências mudarem
  useEffect(() => {
    if (autoFetch) {
      fetchDevices();
    }
  }, [fetchDevices, autoFetch]);
  
  // Configurar atualização automática se o intervalo for fornecido
  useEffect(() => {
    if (refreshInterval && autoFetch) {
      const intervalId = setInterval(() => {
        fetchDevices();
      }, refreshInterval);
      
      return () => clearInterval(intervalId);
    }
    
    return undefined;
  }, [refreshInterval, fetchDevices, autoFetch]);
  
  // Função para mudar de página
  const changePage = useCallback((newPage: number) => {
    setPage(newPage);
  }, [setPage]);
  
  // Calcular número total de páginas
  const totalPages = Math.ceil(totalDevices / filters.limit);
  
  return {
    devices,
    totalDevices,
    isLoading,
    error,
    refetch: fetchDevices,
    filters,
    totalPages,
    currentPage: filters.page,
    changePage
  };
};

export default useDeviceList;