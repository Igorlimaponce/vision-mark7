import { useCallback, useEffect, useState } from 'react';
import { getEvents } from '../services/events';
import type { Event } from '../types/events';
import { useEventsStore } from '../store/eventsStore';

interface UseEventsOptions {
  autoFetch?: boolean;
  refreshInterval?: number | null; // em milissegundos
}

/**
 * Hook para buscar e gerenciar eventos
 */
export const useEvents = ({
  autoFetch = true,
  refreshInterval = null
}: UseEventsOptions = {}) => {
  const [isInitialLoading, setIsInitialLoading] = useState(true);

  // Obter estado e métodos do store
  const {
    events,
    totalEvents,
    isLoading,
    error,
    filters,
    setEvents,
    setTotalEvents,
    setLoading,
    setError,
    setPage
  } = useEventsStore();
  
  // Transformar filtros do store para o formato da API
  const apiFilters = useCallback(() => {
    return {
      start_date: filters.startDate?.toISOString(),
      end_date: filters.endDate?.toISOString(),
      device_id: filters.deviceIds.length > 0 ? filters.deviceIds.join(',') : undefined,
      pipeline_id: filters.pipelineIds.length > 0 ? filters.pipelineIds.join(',') : undefined,
      severity: filters.severity.length > 0 ? filters.severity.join(',') : undefined,
      event_type: filters.eventTypes.length > 0 ? filters.eventTypes.join(',') : undefined,
      limit: filters.limit,
      offset: (filters.page - 1) * filters.limit
    };
  }, [filters]);

  // Função para buscar eventos
  const fetchEvents = useCallback(async () => {
    setLoading(true);
    
    try {
      const result = await getEvents(apiFilters());
      setEvents(result.events);
      setTotalEvents(result.total);
      setError(null);
    } catch (err) {
      console.error('Erro ao buscar eventos:', err);
      setError(err instanceof Error ? err.message : 'Erro desconhecido ao buscar eventos');
    } finally {
      setLoading(false);
      setIsInitialLoading(false);
    }
  }, [apiFilters, setEvents, setError, setLoading, setTotalEvents]);

  // Buscar eventos quando as dependências mudarem
  useEffect(() => {
    if (autoFetch) {
      fetchEvents();
    }
  }, [fetchEvents, autoFetch]);

  // Configurar atualização automática se o intervalo for fornecido
  useEffect(() => {
    if (refreshInterval && autoFetch) {
      const intervalId = setInterval(() => {
        fetchEvents();
      }, refreshInterval);
      
      return () => clearInterval(intervalId);
    }
    
    return undefined;
  }, [refreshInterval, fetchEvents, autoFetch]);

  // Função para mudar de página
  const changePage = useCallback((newPage: number) => {
    setPage(newPage);
  }, [setPage]);

  // Cálculo do total de páginas
  const totalPages = Math.ceil(totalEvents / filters.limit);

  return {
    events,
    totalEvents,
    isLoading,
    isInitialLoading,
    error,
    refetch: fetchEvents,
    filters,
    totalPages,
    currentPage: filters.page,
    changePage
  };
};

export default useEvents;