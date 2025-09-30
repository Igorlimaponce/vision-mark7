import { useCallback, useState } from 'react';
import { usePipelinesStore } from '../store/pipelinesStore';

interface DashboardFilterOptions {
  period?: 'today' | 'week' | 'month' | 'custom';
  startDate?: Date;
  endDate?: Date;
  pipelineIds?: string[];
  deviceIds?: string[];
  eventTypes?: string[];
}

/**
 * Hook para fornecer dados para o Dashboard
 */
export const useDashboard = (initialFilters?: DashboardFilterOptions) => {
  // Estados e stores
  const [filters, setFilters] = useState<DashboardFilterOptions>(initialFilters || {
    period: 'today',
  });
  
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const { pipelines } = usePipelinesStore();

  // Dados do dashboard
  const [metrics, setMetrics] = useState({
    totalEvents: 0,
    totalDevicesOnline: 0,
    totalDevicesOffline: 0,
    totalPipelinesRunning: 0,
    eventsOverTime: [] as { timestamp: string; count: number }[],
    eventsByType: [] as { type: string; count: number }[],
    eventsBySeverity: [] as { severity: string; count: number }[],
    topDevices: [] as { device_id: string; name: string; events: number }[]
  });

  // Função para atualizar filtros
  const updateFilters = useCallback((newFilters: Partial<DashboardFilterOptions>) => {
    setFilters(prev => ({ ...prev, ...newFilters }));
  }, []);

  // Função para carregar dados do dashboard com base nos filtros
  const loadDashboardData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    
    try {
      // Aqui, você faria uma chamada API real para buscar os dados
      // Por enquanto, simulamos alguns dados baseados nos pipelines disponíveis
      
      // Exemplo de simulação de dados
      const activePipelines = pipelines.filter(p => p.status === 'running');
      
      // Simulando contagens de eventos por tipo
      const mockEventTypes = ['person_detected', 'vehicle_detected', 'motion_detected', 'area_violation'];
      const eventsByType = mockEventTypes.map(type => ({
        type,
        count: Math.floor(Math.random() * 100)
      }));
      
      // Simulando contagens de eventos por severidade
      const mockSeverities = ['info', 'warning', 'error', 'critical'];
      const eventsBySeverity = mockSeverities.map(severity => ({
        severity,
        count: Math.floor(Math.random() * 50)
      }));
      
      // Simulando evolução de eventos ao longo do tempo (últimas 24h)
      const eventsOverTime = Array.from({ length: 24 }, (_, i) => {
        const date = new Date();
        date.setHours(date.getHours() - 24 + i);
        return {
          timestamp: date.toISOString(),
          count: Math.floor(Math.random() * 30)
        };
      });
      
      // Simulando top dispositivos
      const topDevices = Array.from({ length: 5 }, (_, i) => ({
        device_id: `device-${i + 1}`,
        name: `Device ${i + 1}`,
        events: Math.floor(Math.random() * 200)
      })).sort((a, b) => b.events - a.events);
      
      // Atualizar métricas
      setMetrics({
        totalEvents: eventsByType.reduce((sum, item) => sum + item.count, 0),
        totalDevicesOnline: Math.floor(Math.random() * 10) + 5,
        totalDevicesOffline: Math.floor(Math.random() * 3),
        totalPipelinesRunning: activePipelines.length,
        eventsOverTime,
        eventsByType,
        eventsBySeverity,
        topDevices
      });
      
    } catch (err) {
      console.error('Erro ao carregar dados do dashboard:', err);
      setError(err instanceof Error ? err.message : 'Erro desconhecido ao carregar dados');
    } finally {
      setIsLoading(false);
    }
  }, [pipelines]);

  // Função para exportar dados
  const exportDashboardData = useCallback((format: 'csv' | 'json' | 'pdf') => {
    // Implementação de exportação dos dados do dashboard
    console.log(`Exportando dados do dashboard em formato ${format}`);
    
    // Simulando funcionalidade de exportação
    const exportData = {
      metrics,
      filters,
      exportedAt: new Date().toISOString(),
      format
    };
    
    // Na implementação real, você retornaria um blob ou URL para download
    return exportData;
  }, [metrics, filters]);

  return {
    filters,
    metrics,
    isLoading,
    error,
    updateFilters,
    loadDashboardData,
    exportDashboardData
  };
};

export default useDashboard;