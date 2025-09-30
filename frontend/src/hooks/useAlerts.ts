import { useCallback, useEffect, useState } from 'react';

interface AlertFilters {
  severity?: string[];
  eventType?: string[];
  startDate?: Date;
  endDate?: Date;
  deviceIds?: string[];
  pipelineIds?: string[];
  read?: boolean;
  limit?: number;
  offset?: number;
}

/**
 * Hook para gerenciar alertas e notificações do sistema
 */
export const useAlerts = (initialFilters?: AlertFilters) => {
  // Estados do hook
  const [filters, setFilters] = useState<AlertFilters>(initialFilters || {
    severity: ['critical', 'error'],
    limit: 20,
    offset: 0,
  });
  
  const [alerts, setAlerts] = useState<any[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [total, setTotal] = useState(0);
  
  // Função para buscar alertas com base nos filtros
  const fetchAlerts = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    
    try {
      // Aqui você faria uma chamada real para a API
      // Por enquanto, simularemos alguns alertas
      
      // Simulando uma chamada API com atraso
      await new Promise(resolve => setTimeout(resolve, 500));
      
      // Dados de exemplo
      const mockAlerts = Array.from({ length: 30 }, (_, i) => {
        const severities = ['info', 'warning', 'error', 'critical'];
        const eventTypes = ['person_detected', 'vehicle_detected', 'motion_detected', 'area_violation'];
        const now = new Date();
        const timestamp = new Date(now.getTime() - Math.random() * 86400000 * 3); // Até 3 dias atrás
        
        return {
          id: `alert-${i + 1}`,
          event_id: `event-${i + 1}`,
          severity: severities[Math.floor(Math.random() * severities.length)],
          event_type: eventTypes[Math.floor(Math.random() * eventTypes.length)],
          timestamp: timestamp.toISOString(),
          device_id: `device-${Math.floor(Math.random() * 10) + 1}`,
          device_name: `Device ${Math.floor(Math.random() * 10) + 1}`,
          pipeline_id: `pipeline-${Math.floor(Math.random() * 5) + 1}`,
          pipeline_name: `Pipeline ${Math.floor(Math.random() * 5) + 1}`,
          message: `Alert message for ${eventTypes[Math.floor(Math.random() * eventTypes.length)]}`,
          details: {
            confidence: Math.random() * 100,
            bbox: [Math.random() * 100, Math.random() * 100, Math.random() * 100, Math.random() * 100]
          },
          image_url: `https://example.com/images/alert-${i + 1}.jpg`,
          read: Math.random() > 0.3, // 30% não lidos
        };
      });
      
      // Filtrar alertas de acordo com os filtros atuais
      let filteredAlerts = [...mockAlerts];
      
      // Filtrar por severidade
      if (filters.severity && filters.severity.length > 0) {
        filteredAlerts = filteredAlerts.filter(a => filters.severity!.includes(a.severity));
      }
      
      // Filtrar por tipo de evento
      if (filters.eventType && filters.eventType.length > 0) {
        filteredAlerts = filteredAlerts.filter(a => filters.eventType!.includes(a.event_type));
      }
      
      // Filtrar por dispositivo
      if (filters.deviceIds && filters.deviceIds.length > 0) {
        filteredAlerts = filteredAlerts.filter(a => filters.deviceIds!.includes(a.device_id));
      }
      
      // Filtrar por pipeline
      if (filters.pipelineIds && filters.pipelineIds.length > 0) {
        filteredAlerts = filteredAlerts.filter(a => filters.pipelineIds!.includes(a.pipeline_id));
      }
      
      // Filtrar por status de leitura
      if (filters.read !== undefined) {
        filteredAlerts = filteredAlerts.filter(a => a.read === filters.read);
      }
      
      // Filtrar por data
      if (filters.startDate) {
        filteredAlerts = filteredAlerts.filter(a => new Date(a.timestamp) >= filters.startDate!);
      }
      
      if (filters.endDate) {
        filteredAlerts = filteredAlerts.filter(a => new Date(a.timestamp) <= filters.endDate!);
      }
      
      // Ordenar por timestamp (mais recentes primeiro)
      filteredAlerts.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
      
      // Aplicar paginação
      const total = filteredAlerts.length;
      const paginatedAlerts = filteredAlerts.slice(
        filters.offset || 0,
        (filters.offset || 0) + (filters.limit || 20)
      );
      
      // Contar não lidos
      const unread = filteredAlerts.filter(a => !a.read).length;
      
      setAlerts(paginatedAlerts);
      setTotal(total);
      setUnreadCount(unread);
    } catch (err) {
      console.error('Erro ao buscar alertas:', err);
      setError(err instanceof Error ? err.message : 'Erro desconhecido ao buscar alertas');
    } finally {
      setIsLoading(false);
    }
  }, [filters]);
  
  // Buscar alertas quando os filtros mudarem
  useEffect(() => {
    fetchAlerts();
  }, [fetchAlerts]);
  
  // Função para atualizar filtros
  const updateFilters = useCallback((newFilters: Partial<AlertFilters>) => {
    setFilters(prev => ({
      ...prev,
      ...newFilters,
      // Resetar offset ao mudar filtros
      offset: newFilters.hasOwnProperty('offset') ? newFilters.offset : 0
    }));
  }, []);
  
  // Função para marcar alerta como lido
  const markAsRead = useCallback(async (alertId: string) => {
    try {
      // Simulação de chamada à API
      await new Promise(resolve => setTimeout(resolve, 200));
      
      // Atualizar estado local
      setAlerts(prev => prev.map(alert => 
        alert.id === alertId 
          ? { ...alert, read: true } 
          : alert
      ));
      
      // Atualizar contador de não lidos
      setUnreadCount(prev => Math.max(0, prev - 1));
      
      return true;
    } catch (err) {
      console.error(`Erro ao marcar alerta ${alertId} como lido:`, err);
      return false;
    }
  }, []);
  
  // Função para marcar todos como lidos
  const markAllAsRead = useCallback(async () => {
    try {
      // Simulação de chamada à API
      await new Promise(resolve => setTimeout(resolve, 300));
      
      // Atualizar estado local
      setAlerts(prev => prev.map(alert => ({ ...alert, read: true })));
      
      // Atualizar contador de não lidos
      setUnreadCount(0);
      
      return true;
    } catch (err) {
      console.error('Erro ao marcar todos alertas como lidos:', err);
      return false;
    }
  }, []);
  
  // Função para mudar de página
  const changePage = useCallback((page: number) => {
    const newOffset = (page - 1) * (filters.limit || 20);
    updateFilters({ offset: newOffset });
  }, [filters.limit, updateFilters]);
  
  // Calcular página atual e total de páginas
  const currentPage = Math.floor((filters.offset || 0) / (filters.limit || 20)) + 1;
  const totalPages = Math.ceil(total / (filters.limit || 20));
  
  return {
    alerts,
    unreadCount,
    isLoading,
    error,
    filters,
    total,
    currentPage,
    totalPages,
    updateFilters,
    fetchAlerts,
    markAsRead,
    markAllAsRead,
    changePage
  };
};

export default useAlerts;