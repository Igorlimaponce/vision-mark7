import { useState, useCallback } from 'react';
import { 
  createPipeline, 
  updatePipeline, 
  deletePipeline as apiDeletePipeline,
  validatePipeline as apiValidatePipeline
} from '../services/pipelines';
import type { Pipeline } from '../types/pipeline';
import { usePipelinesStore } from '../store/pipelinesStore';

/**
 * Hook para operações CRUD de pipelines
 */
export const usePipelineCrud = () => {
  // Estados locais
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [validationResult, setValidationResult] = useState<{
    valid: boolean;
    errors?: string[];
  }>({ valid: false });

  // Acessar store global de pipelines
  const { fetchPipelines } = usePipelinesStore();
  
  /**
   * Criar novo pipeline
   * @param pipelineData Dados do pipeline a ser criado
   */
  const createNewPipeline = useCallback(
    async (pipelineData: Omit<Pipeline, 'id'>) => {
      setIsLoading(true);
      setError(null);
      
      try {
        // Validar pipeline antes de criar
        const validation = await apiValidatePipeline(pipelineData);
        setValidationResult(validation);
        
        if (!validation.valid) {
          throw new Error(`Pipeline inválido: ${validation.errors?.join(', ')}`);
        }
        
        // Criar pipeline
        const newPipeline = await createPipeline(pipelineData);
        
        // Atualizar lista de pipelines no store
        fetchPipelines();
        
        return newPipeline;
      } catch (err) {
        console.error('Erro ao criar pipeline:', err);
        setError(err instanceof Error ? err.message : 'Erro desconhecido ao criar pipeline');
        throw err;
      } finally {
        setIsLoading(false);
      }
    },
    [fetchPipelines]
  );
  
  /**
   * Atualizar pipeline existente
   * @param pipelineId ID do pipeline a ser atualizado
   * @param pipelineData Dados parciais para atualização
   */
  const updateExistingPipeline = useCallback(
    async (pipelineId: string, pipelineData: Partial<Pipeline>) => {
      setIsLoading(true);
      setError(null);
      
      try {
        // Atualizar pipeline
        const updatedPipeline = await updatePipeline(pipelineId, pipelineData);
        
        // Atualizar lista de pipelines no store
        fetchPipelines();
        
        return updatedPipeline;
      } catch (err) {
        console.error(`Erro ao atualizar pipeline ${pipelineId}:`, err);
        setError(
          err instanceof Error 
            ? err.message 
            : `Erro desconhecido ao atualizar pipeline ${pipelineId}`
        );
        throw err;
      } finally {
        setIsLoading(false);
      }
    },
    [fetchPipelines]
  );
  
  /**
   * Excluir pipeline
   * @param pipelineId ID do pipeline a ser excluído
   */
  const deletePipeline = useCallback(
    async (pipelineId: string) => {
      setIsLoading(true);
      setError(null);
      
      try {
        // Excluir pipeline
        await apiDeletePipeline(pipelineId);
        
        // Atualizar lista de pipelines no store
        fetchPipelines();
        
        return true;
      } catch (err) {
        console.error(`Erro ao excluir pipeline ${pipelineId}:`, err);
        setError(
          err instanceof Error 
            ? err.message 
            : `Erro desconhecido ao excluir pipeline ${pipelineId}`
        );
        throw err;
      } finally {
        setIsLoading(false);
      }
    },
    [fetchPipelines]
  );
  
  /**
   * Validar pipeline
   * @param pipelineData Dados do pipeline a serem validados
   */
  const validatePipeline = useCallback(
    async (pipelineData: Omit<Pipeline, 'id'> | Pipeline) => {
      setIsLoading(true);
      setError(null);
      
      try {
        const result = await apiValidatePipeline(pipelineData);
        setValidationResult(result);
        return result;
      } catch (err) {
        console.error('Erro ao validar pipeline:', err);
        setError(
          err instanceof Error 
            ? err.message 
            : 'Erro desconhecido ao validar pipeline'
        );
        throw err;
      } finally {
        setIsLoading(false);
      }
    },
    []
  );

  return {
    // Estados
    isLoading,
    error,
    validationResult,
    
    // Ações
    createPipeline: createNewPipeline,
    updatePipeline: updateExistingPipeline,
    deletePipeline,
    validatePipeline
  };
};

export default usePipelineCrud;