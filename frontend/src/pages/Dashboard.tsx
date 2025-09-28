import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { BarChart3, Activity, AlertTriangle, TrendingUp, Download, RefreshCw } from 'lucide-react';
import { XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, AreaChart, Area } from 'recharts';
import { Card } from '../components/common/Card';
import { Button } from '../components/common/Button';
import { Loading } from '../components/common/Loading';
import { 
  VehicleCountWidget, 
  DetectionTrendsWidget
} from '../components/dashboard/widgets';
import { RealTimeMetrics } from '../components/dashboard/RealTimeMetrics';
import { dashboardApi } from '../api/dashboardApi';
import { useAuth } from '../hooks/useAuth';
import { AUTH_CONFIG } from '../config/auth';
import { notifications } from '../utils/notifications';
import toast from 'react-hot-toast';

// Performance data - this could be fetched from API in the future
const performanceData = [
  { hora: '00:00', cpu: 35, memoria: 45, fps: 28 },
  { hora: '04:00', cpu: 32, memoria: 42, fps: 30 },
  { hora: '08:00', cpu: 55, memoria: 68, fps: 25 },
  { hora: '12:00', cpu: 78, memoria: 82, fps: 22 },
  { hora: '16:00', cpu: 65, memoria: 75, fps: 24 },
  { hora: '20:00', cpu: 48, memoria: 58, fps: 27 }
];

export const Dashboard: React.FC = () => {
  const { hasPermission } = useAuth();
  const [timeRange, setTimeRange] = useState('7d');
  const queryClient = useQueryClient();
  
  const canExport = hasPermission(AUTH_CONFIG.permissions.ANALYTICS_EXPORT);

  // React Query para métricas gerais
  const { 
    data: metrics, 
    isLoading: metricsLoading, 
    error: metricsError 
  } = useQuery({
    queryKey: ['dashboard-metrics'],
    queryFn: dashboardApi.getMetrics,
    refetchInterval: 30000, // Atualizar a cada 30 segundos
    staleTime: 10000, // 10 segundos
  });

  // React Query para status dos dispositivos
  const { 
    data: devicesStatus, 
    isLoading: devicesLoading 
  } = useQuery({
    queryKey: ['dashboard-devices-status'],
    queryFn: dashboardApi.getDevicesStatus,
    refetchInterval: 30000,
    staleTime: 15000,
  });

  // React Query para eventos recentes
  const { 
    data: recentEvents, 
    isLoading: eventsLoading 
  } = useQuery({
    queryKey: ['dashboard-recent-events'],
    queryFn: dashboardApi.getRecentEvents,
    refetchInterval: 15000, // Atualizar mais frequentemente
    staleTime: 5000,
  });

  // React Query para estatísticas de pipelines
  const { 
    data: pipelineStats, 
    isLoading: pipelineLoading 
  } = useQuery({
    queryKey: ['dashboard-pipeline-stats'],
    queryFn: dashboardApi.getPipelineStats,
    refetchInterval: 30000,
    staleTime: 20000,
  });

  const isLoading = metricsLoading || devicesLoading || eventsLoading || pipelineLoading;
  const hasError = metricsError;

  const handleRefresh = async () => {
    toast.success('Atualizando dados...');
    await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
  };

  const handleExport = (format: string) => {
    notifications.success(`Exportando dados em formato ${format}...`);
  };

  // Loading state
  if (isLoading && !metrics) {
    return (
      <div className="p-6">
        <div className="flex items-center justify-center h-64">
          <Loading size="lg" />
        </div>
      </div>
    );
  }

  // Error state
  if (hasError) {
    return (
      <div className="p-6">
        <div className="text-center py-12">
          <p className="text-red-600 mb-4">Erro ao carregar dashboard</p>
          <Button onClick={handleRefresh}>Tentar Novamente</Button>
        </div>
      </div>
    );
  }

  // Preparar dados para gráficos
  const deviceChartData = devicesStatus ? [
    { name: 'Online', value: devicesStatus.data.online, color: '#4CAF50' },
    { name: 'Offline', value: devicesStatus.data.offline, color: '#F44336' },
    { name: 'Aviso', value: devicesStatus.data.warning, color: '#FFC107' },
  ] : [];

  const pipelineChartData = pipelineStats ? [
    { name: 'Ativo', value: pipelineStats.active_pipelines, color: '#4CAF50' },
    { name: 'Pausado', value: pipelineStats.paused_pipelines, color: '#FFC107' },
    { name: 'Falha', value: pipelineStats.failed_pipelines, color: '#F44336' },
  ] : [];

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Dashboard & Analytics</h1>
          <p className="text-gray-600">Visão geral e análise detalhada do sistema AIOS</p>
        </div>
        
        <div className="flex items-center gap-3">
          <Button
            variant="secondary"
            size="sm"
            onClick={handleRefresh}
            className="flex items-center gap-1"
            disabled={isLoading}
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
            Atualizar
          </Button>
          
          <select
            value={timeRange}
            onChange={(e) => setTimeRange(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-orange-500"
          >
            <option value="24h">Últimas 24h</option>
            <option value="7d">Últimos 7 dias</option>
            <option value="30d">Últimos 30 dias</option>
            <option value="90d">Últimos 90 dias</option>
          </select>
          
          {canExport && (
            <div className="flex gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => handleExport('pdf')}
                className="flex items-center gap-1"
              >
                <Download className="w-4 h-4" />
                PDF
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => handleExport('csv')}
                className="flex items-center gap-1"
              >
                <Download className="w-4 h-4" />
                CSV
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* Cards de Métricas Principais */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Dispositivos Ativos</p>
              <p className="text-2xl font-bold text-gray-900">
                {metrics?.devices?.online || 0}
              </p>
              <p className="text-xs text-gray-500">
                de {metrics?.devices?.total || 0} total
              </p>
            </div>
            <div className="p-3 bg-green-100 rounded-lg">
              <Activity className="w-6 h-6 text-green-600" />
            </div>
          </div>
        </Card>

        <Card className="p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Pipelines Ativos</p>
              <p className="text-2xl font-bold text-gray-900">
                {pipelineStats?.active_pipelines || 0}
              </p>
              <p className="text-xs text-gray-500">
                de {pipelineStats?.total_pipelines || 0} total
              </p>
            </div>
            <div className="p-3 bg-blue-100 rounded-lg">
              <BarChart3 className="w-6 h-6 text-blue-600" />
            </div>
          </div>
        </Card>

        <Card className="p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Eventos (24h)</p>
              <p className="text-2xl font-bold text-gray-900">
                {metrics?.events?.last_24h || 0}
              </p>
              <p className="text-xs text-gray-500">
                {pipelineStats?.success_rate ? `${pipelineStats.success_rate}% sucesso` : 'N/A'}
              </p>
            </div>
            <div className="p-3 bg-orange-100 rounded-lg">
              <AlertTriangle className="w-6 h-6 text-orange-600" />
            </div>
          </div>
        </Card>

        <Card className="p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Uptime</p>
              <p className="text-2xl font-bold text-gray-900">
                {metrics?.system?.uptime_hours || 0}h
              </p>
              <p className="text-xs text-gray-500">
                CPU: {metrics?.system?.cpu_usage || 0}%
              </p>
            </div>
            <div className="p-3 bg-purple-100 rounded-lg">
              <TrendingUp className="w-6 h-6 text-purple-600" />
            </div>
          </div>
        </Card>
      </div>

      {/* Componentes especializados */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <VehicleCountWidget />
        <DetectionTrendsWidget />
      </div>

      {/* Gráficos */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Status dos Dispositivos */}
        <Card className="p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Status dos Dispositivos</h3>
          {deviceChartData.length > 0 ? (
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie
                  data={deviceChartData}
                  cx="50%"
                  cy="50%"
                  outerRadius={80}
                  dataKey="value"
                >
                  {deviceChartData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex items-center justify-center h-48">
              <Loading />
            </div>
          )}
        </Card>

        {/* Status dos Pipelines */}
        <Card className="p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Status dos Pipelines</h3>
          {pipelineChartData.length > 0 ? (
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie
                  data={pipelineChartData}
                  cx="50%"
                  cy="50%"
                  outerRadius={80}
                  dataKey="value"
                >
                  {pipelineChartData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex items-center justify-center h-48">
              <Loading />
            </div>
          )}
        </Card>
      </div>

      {/* Performance do Sistema */}
      <Card className="p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Performance do Sistema</h3>
        <ResponsiveContainer width="100%" height={300}>
          <AreaChart data={performanceData}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="hora" />
            <YAxis />
            <Tooltip />
            <Area type="monotone" dataKey="cpu" stackId="1" stroke="#FF6B35" fill="#FF6B35" fillOpacity={0.6} />
            <Area type="monotone" dataKey="memoria" stackId="1" stroke="#2D2D2D" fill="#2D2D2D" fillOpacity={0.6} />
          </AreaChart>
        </ResponsiveContainer>
      </Card>

      {/* Eventos Recentes */}
      <Card className="p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Eventos Recentes</h3>
        {recentEvents && recentEvents.length > 0 ? (
          <div className="space-y-3">
            {recentEvents.slice(0, 5).map((event) => (
              <div key={event.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                <div className="flex items-center gap-3">
                  <div className={`w-2 h-2 rounded-full ${
                    event.severity === 'high' ? 'bg-red-500' :
                    event.severity === 'medium' ? 'bg-yellow-500' : 'bg-green-500'
                  }`} />
                  <div>
                    <p className="text-sm font-medium text-gray-900">{event.message}</p>
                    <p className="text-xs text-gray-500">{event.device_name}</p>
                  </div>
                </div>
                <span className="text-xs text-gray-400">
                  {new Date(event.created_at).toLocaleTimeString()}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-8">
            <p className="text-gray-500">Nenhum evento recente</p>
          </div>
        )}
      </Card>

      {/* Métricas em Tempo Real */}
      <RealTimeMetrics />
    </div>
  );
};