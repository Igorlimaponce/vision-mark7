import { create } from 'zustand';
import { getPipeline, getPipelines } from '../services/pipelines';
import type { Pipeline } from '../types/pipeline';

interface PipelinesFilter {
  query?: string;
  status?: string;
  limit?: number;
  offset?: number;
}

interface PipelinesState {
  // Estado
  pipelines: Pipeline[];
  selectedPipeline: Pipeline | null;
  totalPipelines: number;
  isLoading: boolean;
  error: string | null;

  // Ações
  fetchPipelines: (filters?: PipelinesFilter) => Promise<void>;
  fetchPipeline: (id: string) => Promise<void>;
  setSelectedPipeline: (pipeline: Pipeline | null) => void;
}

export const usePipelinesStore = create<PipelinesState>((set) => ({
  // Estado inicial
  pipelines: [],
  selectedPipeline: null,
  totalPipelines: 0,
  isLoading: false,
  error: null,

  // Ações
  fetchPipelines: async (filters = {}) => {
    set({ isLoading: true, error: null });
    
    try {
      const result = await getPipelines(filters);
      set({ 
        pipelines: result.pipelines, 
        totalPipelines: result.total,
        isLoading: false 
      });
    } catch (err) {
      console.error('Erro ao buscar pipelines:', err);
      set({ 
        isLoading: false, 
        error: err instanceof Error ? err.message : 'Erro desconhecido ao buscar pipelines' 
      });
    }
  },

  fetchPipeline: async (id: string) => {
    set({ isLoading: true, error: null });
    
    try {
      const pipeline = await getPipeline(id);
      set({ selectedPipeline: pipeline, isLoading: false });
    } catch (err) {
      console.error(`Erro ao buscar pipeline ${id}:`, err);
      set({ 
        isLoading: false, 
        error: err instanceof Error ? err.message : `Erro desconhecido ao buscar pipeline ${id}` 
      });
    }
  },

  setSelectedPipeline: (pipeline: Pipeline | null) => {
    set({ selectedPipeline: pipeline });
  }
}));

export default usePipelinesStore;