import api from './api';
import type { Pipeline, PipelineExecution } from '../types/pipeline';

// Buscar todos os pipelines
export const getPipelines = async (
  filters?: {
    status?: string;
    query?: string;
    limit?: number;
    offset?: number;
  }
): Promise<{ pipelines: Pipeline[]; total: number }> => {
  const response = await api.get('/pipelines/', { params: filters });
  return response.data;
};

// Buscar um pipeline específico
export const getPipeline = async (pipelineId: string): Promise<Pipeline> => {
  const response = await api.get(`/pipelines/${pipelineId}`);
  return response.data;
};

// Criar um novo pipeline
export const createPipeline = async (pipelineData: Omit<Pipeline, 'id'>): Promise<Pipeline> => {
  const response = await api.post('/pipelines/', pipelineData);
  return response.data;
};

// Atualizar um pipeline existente
export const updatePipeline = async (
  pipelineId: string,
  pipelineData: Partial<Pipeline>
): Promise<Pipeline> => {
  const response = await api.put(`/pipelines/${pipelineId}`, pipelineData);
  return response.data;
};

// Excluir um pipeline
export const deletePipeline = async (pipelineId: string): Promise<void> => {
  await api.delete(`/pipelines/${pipelineId}`);
};

// Validar pipeline antes de salvar
export const validatePipeline = async (
  pipelineData: Omit<Pipeline, 'id'> | Pipeline
): Promise<{ valid: boolean; errors?: string[] }> => {
  const response = await api.post('/pipelines/validate', pipelineData);
  return response.data;
};

// Implantar pipeline (iniciar processamento no AI Service)
export const deployPipeline = async (
  pipelineId: string,
  deploymentData?: { 
    deviceId?: string;
    mediaSource?: string;
    configuration?: Record<string, any>;
  }
): Promise<PipelineExecution> => {
  const response = await api.post(`/pipelines/${pipelineId}/deploy`, deploymentData || {});
  return response.data;
};

// Parar execução de pipeline
export const stopPipeline = async (pipelineId: string): Promise<void> => {
  await api.post(`/pipelines/${pipelineId}/stop`);
};

// Obter histórico de execuções de um pipeline
export const getPipelineExecutions = async (
  pipelineId: string
): Promise<PipelineExecution[]> => {
  const response = await api.get(`/pipelines/${pipelineId}/executions`);
  return response.data;
};