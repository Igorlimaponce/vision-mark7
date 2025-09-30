// Este é um hook personalizado para gerenciar a implementação/execução de pipelines

import { useState, useCallback } from 'react';
import { deployPipeline, stopPipeline, validatePipeline } from '../services/pipelines';
import type { Pipeline } from '../types/pipeline';

interface DeployOptions {
  deviceId?: string;
  mediaSource?: string;
  configuration?: Record<string, any>;
}

/**
 * Hook para gerenciar operações de implantação e execução de pipelines
 */
export const usePipelineExecution = () => {
  // Estados locais
  const [isDeploying, setIsDeploying] = useState(false);
  const [isValidating, setIsValidating] = useState(false);
  const [isStopping, setIsStopping] = useState(false);
  const [validationResult, setValidationResult] = useState<{valid: boolean; errors?: string[]}>({ valid: false });
  const [deploymentError, setDeploymentError] = useState<string | null>(null);
  const [executionStatus, setExecutionStatus] = useState<string | null>(null);

  // Função para validar um pipeline
  const validatePipelineConfig = useCallback(async (pipeline: Pipeline | Omit<Pipeline, 'id'>) => {
    setIsValidating(true);
    setValidationResult({ valid: false });
    
    try {
      const result = await validatePipeline(pipeline);
      setValidationResult(result);
      return result;
    } catch (err) {
      console.error('Erro ao validar pipeline:', err);
      setValidationResult({ 
        valid: false, 
        errors: [err instanceof Error ? err.message : 'Erro desconhecido ao validar pipeline'] 
      });
      throw err;
    } finally {
      setIsValidating(false);
    }
  }, []);

  // Função para implantar um pipeline
  const deploy = useCallback(async (pipelineId: string, options?: DeployOptions) => {
    setIsDeploying(true);
    setDeploymentError(null);
    setExecutionStatus('deploying');
    
    try {
      const result = await deployPipeline(pipelineId, options);
      setExecutionStatus('running');
      return result;
    } catch (err) {
      console.error('Erro ao implantar pipeline:', err);
      setDeploymentError(err instanceof Error ? err.message : 'Erro desconhecido ao implantar pipeline');
      setExecutionStatus('error');
      throw err;
    } finally {
      setIsDeploying(false);
    }
  }, []);

  // Função para parar um pipeline em execução
  const stop = useCallback(async (pipelineId: string) => {
    setIsStopping(true);
    
    try {
      await stopPipeline(pipelineId);
      setExecutionStatus('stopped');
    } catch (err) {
      console.error('Erro ao parar pipeline:', err);
      setDeploymentError(err instanceof Error ? err.message : 'Erro desconhecido ao parar pipeline');
      throw err;
    } finally {
      setIsStopping(false);
    }
  }, []);

  return {
    // Estados
    isDeploying,
    isValidating,
    isStopping,
    validationResult,
    deploymentError,
    executionStatus,
    
    // Ações
    validatePipeline: validatePipelineConfig,
    deployPipeline: deploy,
    stopPipeline: stop
  };
};

export default usePipelineExecution;