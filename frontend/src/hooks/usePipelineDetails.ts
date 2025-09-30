import { useCallback, useEffect, useState } from 'react';
import { usePipelinesStore } from '../store/pipelinesStore';
import type { Pipeline } from '../types/pipeline';

interface UsePipelineDetailsOptions {
  pipelineId: string;
  autoFetch?: boolean;
}

/**
 * Hook para gerenciar os detalhes de um pipeline específico
 */
export const usePipelineDetails = ({
  pipelineId,
  autoFetch = true
}: UsePipelineDetailsOptions) => {
  const { 
    selectedPipeline, 
    isLoading, 
    error,
    fetchPipeline 
  } = usePipelinesStore();
  
  const [localIsLoading, setLocalIsLoading] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  
  // Função para carregar os detalhes do pipeline
  const loadPipelineDetails = useCallback(async () => {
    if (!pipelineId) {
      setLocalError("ID do pipeline não fornecido");
      return;
    }
    
    setLocalIsLoading(true);
    setLocalError(null);
    
    try {
      await fetchPipeline(pipelineId);
    } catch (err) {
      console.error(`Erro ao carregar pipeline ${pipelineId}:`, err);
      setLocalError(err instanceof Error ? err.message : `Erro ao carregar pipeline ${pipelineId}`);
    } finally {
      setLocalIsLoading(false);
    }
  }, [pipelineId, fetchPipeline]);
  
  // Carregar pipeline quando o componente montar ou o ID mudar
  useEffect(() => {
    if (autoFetch && pipelineId) {
      loadPipelineDetails();
    }
  }, [pipelineId, autoFetch, loadPipelineDetails]);
  
  return {
    pipeline: selectedPipeline as Pipeline | null,
    isLoading: isLoading || localIsLoading,
    error: error || localError,
    refresh: loadPipelineDetails
  };
};

export default usePipelineDetails;