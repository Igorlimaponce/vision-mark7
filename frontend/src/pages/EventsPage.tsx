import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { 
  AlertTriangle, 
  Eye, 
  Settings, 
  Wrench, 
  Shield, 
  Activity,
  Check,
  Filter,
  RefreshCw,
  Clock,
  MapPin
} from 'lucide-react';
import { Card } from '../components/common/Card';
import { Button } from '../components/common/Button';
import { Loading } from '../components/common/Loading';
import { eventsApi } from '../api/eventsApi';
import type { Event, EventsSummary, EventsSearchParams } from '../api/eventsApi';

import { formatDistanceToNow } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import toast from 'react-hot-toast';

const EventTypeIcons = {
  detection: Eye,
  alert: AlertTriangle,
  system: Settings,
  maintenance: Wrench,
  security: Shield,
  performance: Activity,
};

const EventSeverityColors = {
  low: 'bg-green-100 text-green-800',
  medium: 'bg-yellow-100 text-yellow-800',
  high: 'bg-orange-100 text-orange-800',
  critical: 'bg-red-100 text-red-800',
};

interface EventCardProps {
  event: Event;
  onAcknowledge: (id: string) => void;
  isAcknowledging: boolean;
}

const EventCard = ({ event, onAcknowledge, isAcknowledging }: EventCardProps) => {
  const IconComponent = EventTypeIcons[event.type] || AlertTriangle;
  const severityColor = EventSeverityColors[event.severity] || 'bg-gray-100 text-gray-800';

  return (
    <Card className={`p-4 transition-all ${event.acknowledged ? 'opacity-75 border-green-200' : 'border-gray-200'}`}>
      <div className="flex items-start justify-between">
        <div className="flex items-start gap-3 flex-1">
          <div className={`p-2 rounded-lg ${severityColor}`}>
            <IconComponent className="w-5 h-5" />
          </div>
          
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-1">
              <h3 className="font-semibold text-gray-900">{event.title}</h3>
              <span className={`px-2 py-1 rounded-full text-xs font-medium ${severityColor}`}>
                {event.severity.toUpperCase()}
              </span>
            </div>
            
            <p className="text-gray-600 text-sm mb-2">{event.description}</p>
            
            <div className="flex items-center gap-4 text-xs text-gray-500">
              {event.device_name && (
                <span className="flex items-center gap-1">
                  <Settings className="w-3 h-3" />
                  {event.device_name}
                </span>
              )}
              
              {event.location && (
                <span className="flex items-center gap-1">
                  <MapPin className="w-3 h-3" />
                  {event.location}
                </span>
              )}
              
              <span className="flex items-center gap-1">
                <Clock className="w-3 h-3" />
                {formatDistanceToNow(new Date(event.created_at), { 
                  addSuffix: true, 
                  locale: ptBR 
                })}
              </span>
            </div>
            
            {event.acknowledged && event.acknowledged_by && (
              <div className="flex items-center gap-1 mt-2 text-xs text-green-600">
                <Check className="w-3 h-3" />
                Reconhecido por {event.acknowledged_by}
                {event.acknowledged_at && (
                  <span className="text-gray-500">
                    em {formatDistanceToNow(new Date(event.acknowledged_at), { 
                      addSuffix: true, 
                      locale: ptBR 
                    })}
                  </span>
                )}
              </div>
            )}
          </div>
        </div>
        
        <div className="flex items-center gap-2">
          {!event.acknowledged && (
            <Button
              variant="primary"
              size="sm"
              onClick={() => onAcknowledge(event.id)}
              disabled={isAcknowledging}
              className="flex items-center gap-1"
            >
              <Check className="w-4 h-4" />
              Reconhecer
            </Button>
          )}
        </div>
      </div>
    </Card>
  );
};

const EventsSummaryCards = ({ summary }: { summary: EventsSummary | null }) => {
  if (!summary) return null;

  return (
    <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
      <Card className="p-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-gray-600">Total</p>
            <p className="text-2xl font-bold text-gray-900">{summary.total_events}</p>
          </div>
          <Activity className="w-8 h-8 text-gray-500" />
        </div>
      </Card>
      
      <Card className="p-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-gray-600">Pendentes</p>
            <p className="text-2xl font-bold text-orange-600">{summary.pending}</p>
          </div>
          <Clock className="w-8 h-8 text-orange-500" />
        </div>
      </Card>
      
      <Card className="p-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-gray-600">Reconhecidos</p>
            <p className="text-2xl font-bold text-green-600">{summary.acknowledged}</p>
          </div>
          <Check className="w-8 h-8 text-green-500" />
        </div>
      </Card>
      
      <Card className="p-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-gray-600">Críticos</p>
            <p className="text-2xl font-bold text-red-600">{summary.by_severity?.critical || 0}</p>
          </div>
          <AlertTriangle className="w-8 h-8 text-red-500" />
        </div>
      </Card>
    </div>
  );
};

export const EventsPage = () => {
  const queryClient = useQueryClient();
  const [filters, setFilters] = useState<EventsSearchParams>({
    skip: 0,
    limit: 20,
    event_type: undefined,
    severity: undefined,
    acknowledged: undefined,
  });
  const [acknowledgeLoading, setAcknowledgeLoading] = useState<string | null>(null);

  // React Query para eventos
  const { 
    data: eventsResponse, 
    isLoading: eventsLoading, 
    error: eventsError,
    refetch: refetchEvents 
  } = useQuery({
    queryKey: ['events', filters],
    queryFn: () => eventsApi.getEvents(filters),
    refetchInterval: 30000, // 30 segundos
    staleTime: 10000,
  });

  // React Query para resumo de eventos
  const { data: summary } = useQuery({
    queryKey: ['events-summary'],
    queryFn: () => eventsApi.getEventsSummary(),
    refetchInterval: 60000, // 1 minuto
    staleTime: 30000,
  });

  const events = eventsResponse?.events || [];

  // Mutation para reconhecer eventos
  const acknowledgeMutation = useMutation({
    mutationFn: eventsApi.acknowledgeEvent,
    onMutate: (eventId) => {
      setAcknowledgeLoading(eventId);
    },
    onSuccess: () => {
      toast.success('Evento reconhecido com sucesso');
      queryClient.invalidateQueries({ queryKey: ['events'] });
      queryClient.invalidateQueries({ queryKey: ['events-summary'] });
    },
    onError: () => {
      toast.error('Erro ao reconhecer evento');
    },
    onSettled: () => {
      setAcknowledgeLoading(null);
    }
  });

  // TODO: Implementar WebSocket para eventos em tempo real

  const handleAcknowledge = (eventId: string) => {
    acknowledgeMutation.mutate(eventId);
  };

  const handleFilterChange = (key: keyof EventsSearchParams, value: any) => {
    setFilters(prev => ({
      ...prev,
      [key]: value,
      skip: 0 // Reset pagination when filtering
    }));
  };

  const handleRefresh = () => {
    toast.success('Atualizando eventos...');
    refetchEvents();
    queryClient.invalidateQueries({ queryKey: ['events-summary'] });
  };

  const loadMore = () => {
    setFilters(prev => ({
      ...prev,
      skip: (prev.skip || 0) + (prev.limit || 20)
    }));
  };

  // Loading state
  if (eventsLoading && !events.length) {
    return (
      <div className="p-6">
        <div className="flex items-center justify-center h-64">
          <Loading size="lg" />
        </div>
      </div>
    );
  }

  // Error state
  if (eventsError) {
    return (
      <div className="p-6">
        <div className="text-center py-12">
          <AlertTriangle className="w-12 h-12 text-red-500 mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-gray-900 mb-2">Erro ao carregar eventos</h2>
          <p className="text-gray-600 mb-4">
            Não foi possível carregar a lista de eventos.
          </p>
          <Button onClick={handleRefresh}>Tentar Novamente</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Eventos & Alertas</h1>
          <p className="text-gray-600">Monitore e gerencie eventos do sistema</p>
        </div>
        
        <Button
          variant="secondary"
          onClick={handleRefresh}
          disabled={eventsLoading}
          className="flex items-center gap-2"
        >
          <RefreshCw className={`w-4 h-4 ${eventsLoading ? 'animate-spin' : ''}`} />
          Atualizar
        </Button>
      </div>

      {/* Summary Cards */}
      <EventsSummaryCards summary={summary || null} />

      {/* Filters */}
      <Card className="p-4">
        <div className="flex items-center gap-4">
          <Filter className="w-5 h-5 text-gray-500" />
          <div className="flex items-center gap-4 flex-1">
            <select
              value={filters.event_type || ''}
              onChange={(e) => handleFilterChange('event_type', e.target.value || undefined)}
              className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-orange-500"
            >
              <option value="">Todos os tipos</option>
              <option value="detection">Detecção</option>
              <option value="alert">Alerta</option>
              <option value="system">Sistema</option>
              <option value="maintenance">Manutenção</option>
              <option value="security">Segurança</option>
              <option value="performance">Performance</option>
            </select>
            
            <select
              value={filters.severity || ''}
              onChange={(e) => handleFilterChange('severity', e.target.value || undefined)}
              className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-orange-500"
            >
              <option value="">Todas as severidades</option>
              <option value="low">Baixa</option>
              <option value="medium">Média</option>
              <option value="high">Alta</option>
              <option value="critical">Crítica</option>
            </select>
            
            <select
              value={filters.acknowledged === undefined ? '' : filters.acknowledged.toString()}
              onChange={(e) => handleFilterChange('acknowledged', 
                e.target.value === '' ? undefined : e.target.value === 'true'
              )}
              className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-orange-500"
            >
              <option value="">Todos os status</option>
              <option value="false">Pendentes</option>
              <option value="true">Reconhecidos</option>
            </select>
          </div>
        </div>
      </Card>

      {/* Events List */}
      {events.length === 0 ? (
        <Card className="p-12">
          <div className="text-center">
            <Activity className="w-16 h-16 text-gray-300 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">
              Nenhum evento encontrado
            </h3>
            <p className="text-gray-600">
              Não há eventos para os filtros selecionados
            </p>
          </div>
        </Card>
      ) : (
        <div className="space-y-4">
          {events.map((event) => (
            <EventCard
              key={event.id}
              event={event}
              onAcknowledge={handleAcknowledge}
              isAcknowledging={acknowledgeLoading === event.id}
            />
          ))}
          
          {eventsResponse && eventsResponse.events.length < eventsResponse.total && (
            <div className="text-center pt-4">
              <Button
                variant="secondary"
                onClick={loadMore}
                disabled={eventsLoading}
                className="flex items-center gap-2 mx-auto"
              >
                {eventsLoading ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    Carregando...
                  </>
                ) : (
                  'Carregar Mais'
                )}
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};