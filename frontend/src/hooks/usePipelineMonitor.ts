/**
 * Hook para monitoramento de pipeline em tempo real
 */
import { useCallback, useEffect, useState } from 'react';
import { useWebSocket } from './useWebSocket';
import { usePipelinesStore } from '../store/pipelinesStore';
import type { PipelineNodeData } from '../types/pipeline';

export type NodeMetrics = {
  nodeId: string;
  processingTime: number;
  framesProcessed: number;
  detections: number;
  lastUpdated: string;
};

export type PipelineMetrics = {
  pipelineId: string;
  status: string;
  fps: number;
  totalFramesProcessed: number;
  totalDetections: number;
  startTime: string | null;
  uptime: number; // em segundos
  nodeMetrics: Record<string, NodeMetrics>;
};

interface UsePipelineMonitorOptions {
  pipelineId: string;
}

/**
 * Hook para monitorar execução de pipeline em tempo real
 */
export const usePipelineMonitor = ({ pipelineId }: UsePipelineMonitorOptions) => {
  // Estado do hook
  const [metrics, setMetrics] = useState<PipelineMetrics>({
    pipelineId,
    status: 'idle',
    fps: 0,
    totalFramesProcessed: 0,
    totalDetections: 0,
    startTime: null,
    uptime: 0,
    nodeMetrics: {}
  });
  
  const [activeNodes, setActiveNodes] = useState<string[]>([]);
  const [errorNodes, setErrorNodes] = useState<Record<string, string>>({});
  const [lastFrame, setLastFrame] = useState<string | null>(null);
  
  // Acessar store de pipelines e WebSocket
  const { selectedPipeline } = usePipelinesStore();
  const webSocket = useWebSocket();

  // Inicializar métricas para os nós do pipeline
  useEffect(() => {
    if (selectedPipeline && selectedPipeline.nodes) {
      const initialNodeMetrics: Record<string, NodeMetrics> = {};
      const nodeIds: string[] = [];
      
      selectedPipeline.nodes.forEach((node: PipelineNodeData) => {
        nodeIds.push(node.id);
        initialNodeMetrics[node.id] = {
          nodeId: node.id,
          processingTime: 0,
          framesProcessed: 0,
          detections: 0,
          lastUpdated: new Date().toISOString()
        };
      });
      
      setMetrics(prev => ({
        ...prev,
        nodeMetrics: initialNodeMetrics
      }));
      
      setActiveNodes([]);
    }
  }, [selectedPipeline]);

  // Handler para atualização de status do pipeline
  const handlePipelineStatusUpdate = useCallback((data: any) => {
    if (data.pipeline_id === pipelineId) {
      setMetrics(prev => ({
        ...prev,
        status: data.status,
        startTime: data.status === 'running' && !prev.startTime 
          ? new Date().toISOString() 
          : prev.startTime
      }));
      
      // Resetar nós ativos se o pipeline parar
      if (data.status === 'stopped' || data.status === 'error') {
        setActiveNodes([]);
      }
    }
  }, [pipelineId]);

  // Handler para atualização de frames do pipeline
  const handleFrameUpdate = useCallback((data: any) => {
    if (data.pipeline_id === pipelineId) {
      const frameData = data.frame_data;
      
      setMetrics(prev => {
        const updatedNodeMetrics = { ...prev.nodeMetrics };
        
        // Atualizar métricas para cada nó com resultados neste frame
        Object.entries(frameData.node_results || {}).forEach(([nodeId, result]: [string, any]) => {
          if (updatedNodeMetrics[nodeId]) {
            updatedNodeMetrics[nodeId] = {
              ...updatedNodeMetrics[nodeId],
              processingTime: result.processing_time || updatedNodeMetrics[nodeId].processingTime,
              framesProcessed: updatedNodeMetrics[nodeId].framesProcessed + 1,
              detections: updatedNodeMetrics[nodeId].detections + (result.detections_count || 0),
              lastUpdated: new Date().toISOString()
            };
          }
        });
        
        // Atualizar métricas gerais do pipeline
        return {
          ...prev,
          fps: frameData.fps || prev.fps,
          totalFramesProcessed: prev.totalFramesProcessed + 1,
          totalDetections: prev.totalDetections + (frameData.detections_count || 0),
          uptime: prev.startTime 
            ? Math.round((new Date().getTime() - new Date(prev.startTime).getTime()) / 1000)
            : prev.uptime,
          nodeMetrics: updatedNodeMetrics
        };
      });
      
      // Atualizar nós ativos
      const activeNodeIds = Object.keys(frameData.node_results || {});
      setActiveNodes(prev => {
        const newActive = [...new Set([...prev, ...activeNodeIds])];
        return newActive;
      });
      
      // Atualizar último frame se disponível
      if (frameData.image_data) {
        setLastFrame(frameData.image_data);
      }
    }
  }, [pipelineId]);

  // Handler para erros de nó
  const handleNodeError = useCallback((data: any) => {
    if (data.pipeline_id === pipelineId && data.node_id) {
      setErrorNodes(prev => ({
        ...prev,
        [data.node_id]: data.error_message || 'Erro desconhecido'
      }));
    }
  }, [pipelineId]);

  // Inscrever-se em eventos de WebSocket quando o componente montar
  useEffect(() => {
    // Inscrever-se nos eventos relevantes
    const unsubscribePipelineStatus = webSocket.onPipelineStatusUpdate(handlePipelineStatusUpdate);
    const unsubscribePipelineFrame = webSocket.onPipelineFrameUpdate(handleFrameUpdate);
    const unsubscribePipelineError = webSocket.onPipelineError(handleNodeError);
    
    // Cancelar inscrição quando o componente desmontar
    return () => {
      unsubscribePipelineStatus();
      unsubscribePipelineFrame();
      unsubscribePipelineError();
    };
  }, [webSocket, handlePipelineStatusUpdate, handleFrameUpdate, handleNodeError]);

  return {
    metrics,
    activeNodes,
    errorNodes,
    lastFrame,
    isRunning: metrics.status === 'running',
    hasErrors: Object.keys(errorNodes).length > 0
  };
};

export default usePipelineMonitor;