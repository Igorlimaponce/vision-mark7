import { useCallback, useEffect, useState } from 'react';
import { getPipelines } from '../services/pipelines';
import type { Pipeline } from '../types/pipeline';

interface UsePipelinesOptions {
  status?: string;
  query?: string;
  limit?: number;
  page?: number;
  autoFetch?: boolean;
}

/**
 * Hook para listar pipelines com suporte a filtros e paginação
 */
export const usePipelines = ({
  status,
  query,
  limit = 20,
  page = 1,
  autoFetch = true
}: UsePipelinesOptions = {}) => {
  // Estados locais
  const [pipelines, setPipelines] = useState<Pipeline[]>([]);
  const [totalPipelines, setTotalPipelines] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(page);
  
  // Calcular offset com base na página atual
  const offset = (currentPage - 1) * limit;
  
  // Transformar filtros para o formato da API
  const apiFilters = useCallback(() => ({
    status,
    query,
    limit,
    offset
  }), [status, query, limit, offset]);
  
  // Função para buscar pipelines
  const fetchPipelines = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    
    try {
      const result = await getPipelines(apiFilters());
      setPipelines(result.pipelines);
      setTotalPipelines(result.total);
    } catch (err) {
      console.error('Erro ao buscar pipelines:', err);
      setError(err instanceof Error ? err.message : 'Erro desconhecido ao buscar pipelines');
    } finally {
      setIsLoading(false);
    }
  }, [apiFilters]);
  
  // Buscar pipelines quando as dependências mudarem
  useEffect(() => {
    if (autoFetch) {
      fetchPipelines();
    }
  }, [fetchPipelines, autoFetch]);
  
  // Função para mudar de página
  const changePage = useCallback((newPage: number) => {
    setCurrentPage(newPage);
  }, []);
  
  // Calcular número total de páginas
  const totalPages = Math.ceil(totalPipelines / limit);
  
  return {
    pipelines,
    totalPipelines,
    isLoading,
    error,
    refetch: fetchPipelines,
    totalPages,
    currentPage,
    changePage
  };
};

export default usePipelines;