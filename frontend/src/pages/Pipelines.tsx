import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Play, Pause, Square, Plus, Monitor, AlertTriangle, CheckCircle, Clock, Edit, Trash2, RefreshCw } from 'lucide-react';
import { Card } from '../components/common/Card';
import { Button } from '../components/common/Button';
import { Loading } from '../components/common/Loading';
import { useAuth } from '../hooks/useAuth';
import { AUTH_CONFIG } from '../config/auth';
import { usePipelines } from '../hooks/usePipelines';
import { deployPipeline, stopPipeline, deletePipeline as deletePipelineService } from '../services/pipelines';
import type { Pipeline } from '../types/pipeline';
import toast from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';

interface PipelineCardProps {
  pipeline: Pipeline;
  onStart: (id: string) => void;
  onStop: (id: string) => void;
  onPause: (id: string) => void;
  onDelete: (id: string) => void;
  onEdit: (id: string) => void;
  isActionLoading: boolean;
}

const PipelineCard = ({ 
  pipeline, 
  onStart, 
  onStop, 
  onPause, 
  onDelete, 
  onEdit, 
  isActionLoading 
}: PipelineCardProps) => {
  const getStatusColor = (status: Pipeline['status']) => {
    switch (status) {
      case 'active':
        return 'bg-green-100 text-green-800';
      case 'inactive':
        return 'bg-gray-100 text-gray-800';
      case 'error':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getStatusIcon = (status: Pipeline['status']) => {
    switch (status) {
      case 'active':
        return <CheckCircle className="w-4 h-4" />;
      case 'inactive':
        return <Clock className="w-4 h-4" />;
      case 'error':
        return <AlertTriangle className="w-4 h-4" />;
      default:
        return <Clock className="w-4 h-4" />;
    }
  };

  const getStatusLabel = (status: Pipeline['status']) => {
    switch (status) {
      case 'active':
        return 'Ativo';
      case 'inactive':
        return 'Inativo';
      case 'error':
        return 'Erro';
      default:
        return 'Desconhecido';
    }
  };

  return (
    <Card className="p-6 hover:shadow-lg transition-shadow">
      <div className="flex justify-between items-start mb-4">
        <div className="flex-1">
          <h3 className="text-lg font-semibold text-gray-900 mb-1">{pipeline.name}</h3>
          <p className="text-gray-600 text-sm mb-2">
            {pipeline.description || 'Sem descrição'}
          </p>
          
          <div className="flex items-center gap-2">
            <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(pipeline.status)}`}>
              {getStatusIcon(pipeline.status)}
              {getStatusLabel(pipeline.status)}
            </span>
            
            {pipeline.nodes && (
              <span className="text-xs text-gray-500">
                {pipeline.nodes.length} nós
              </span>
            )}
          </div>
        </div>
        
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => onEdit(pipeline.id)}
            className="p-2"
          >
            <Edit className="w-4 h-4" />
          </Button>
          
          <Button
            variant="secondary"
            size="sm"
            onClick={() => onDelete(pipeline.id)}
            className="p-2 text-red-600 hover:text-red-700 hover:bg-red-50"
          >
            <Trash2 className="w-4 h-4" />
          </Button>
        </div>
      </div>

      <div className="flex items-center justify-between">
        <div className="text-sm text-gray-500">
          <p>Criado: {new Date(pipeline.created_at).toLocaleDateString()}</p>
          <p>Atualizado: {new Date(pipeline.updated_at).toLocaleDateString()}</p>
        </div>
        
        <div className="flex gap-2">
          {pipeline.status === 'active' ? (
            <>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => onPause(pipeline.id)}
                disabled={isActionLoading}
                className="flex items-center gap-1"
              >
                <Pause className="w-4 h-4" />
                Pausar
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => onStop(pipeline.id)}
                disabled={isActionLoading}
                className="flex items-center gap-1"
              >
                <Square className="w-4 h-4" />
                Parar
              </Button>
            </>
          ) : (
            <Button
              variant="primary"
              size="sm"
              onClick={() => onStart(pipeline.id)}
              disabled={isActionLoading}
              className="flex items-center gap-1"
            >
              <Play className="w-4 h-4" />
              Iniciar
            </Button>
          )}
        </div>
      </div>
    </Card>
  );
};

const PipelineStats = ({ pipelines }: { pipelines: Pipeline[] }) => {
  const stats = {
    total: pipelines.length,
    active: pipelines.filter(p => p.status === 'active').length,
    inactive: pipelines.filter(p => p.status === 'inactive').length,
    error: pipelines.filter(p => p.status === 'error').length,
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
      <Card className="p-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-gray-600">Total</p>
            <p className="text-2xl font-bold text-gray-900">{stats.total}</p>
          </div>
          <Monitor className="w-8 h-8 text-gray-500" />
        </div>
      </Card>
      
      <Card className="p-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-gray-600">Ativos</p>
            <p className="text-2xl font-bold text-green-600">{stats.active}</p>
          </div>
          <CheckCircle className="w-8 h-8 text-green-500" />
        </div>
      </Card>
      
      <Card className="p-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-gray-600">Inativos</p>
            <p className="text-2xl font-bold text-gray-600">{stats.inactive}</p>
          </div>
          <Clock className="w-8 h-8 text-gray-500" />
        </div>
      </Card>
      
      <Card className="p-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-gray-600">Erros</p>
            <p className="text-2xl font-bold text-red-600">{stats.error}</p>
          </div>
          <AlertTriangle className="w-8 h-8 text-red-500" />
        </div>
      </Card>
    </div>
  );
};

export const Pipelines = () => {
  const { hasPermission } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const canCreate = hasPermission(AUTH_CONFIG.permissions.PIPELINE_CREATE);
  const canEdit = hasPermission(AUTH_CONFIG.permissions.PIPELINE_EDIT);
  const canDelete = hasPermission(AUTH_CONFIG.permissions.PIPELINE_DELETE);
  const canExecute = hasPermission(AUTH_CONFIG.permissions.PIPELINE_EXECUTE);

  // React Query para listar pipelines
  const { 
    data: pipelineResponse, 
    isLoading, 
    error,
    refetch 
  } = useQuery({
    queryKey: ['pipelines'],
    queryFn: pipelineApi.getPipelines,
    refetchInterval: 30000, // Atualizar a cada 30 segundos
    staleTime: 10000,
  });

  const pipelines = pipelineResponse?.pipelines || [];

  // Mutations para ações nos pipelines
  const startMutation = useMutation({
    mutationFn: pipelineApi.startPipeline,
    onMutate: (pipelineId) => {
      setActionLoading(pipelineId);
    },
    onSuccess: (data) => {
      toast.success(`Pipeline "${data.name}" iniciado com sucesso`);
      queryClient.invalidateQueries({ queryKey: ['pipelines'] });
    },
    onError: (error) => {
      toast.error('Erro ao iniciar pipeline');
      console.error('Erro ao iniciar pipeline:', error);
    },
    onSettled: () => {
      setActionLoading(null);
    }
  });

  const stopMutation = useMutation({
    mutationFn: pipelineApi.stopPipeline,
    onMutate: (pipelineId) => {
      setActionLoading(pipelineId);
    },
    onSuccess: (data) => {
      toast.success(`Pipeline "${data.name}" parado com sucesso`);
      queryClient.invalidateQueries({ queryKey: ['pipelines'] });
    },
    onError: (error) => {
      toast.error('Erro ao parar pipeline');
      console.error('Erro ao parar pipeline:', error);
    },
    onSettled: () => {
      setActionLoading(null);
    }
  });

  const pauseMutation = useMutation({
    mutationFn: pipelineApi.pausePipeline,
    onMutate: (pipelineId) => {
      setActionLoading(pipelineId);
    },
    onSuccess: (data) => {
      toast.success(`Pipeline "${data.name}" pausado com sucesso`);
      queryClient.invalidateQueries({ queryKey: ['pipelines'] });
    },
    onError: (error) => {
      toast.error('Erro ao pausar pipeline');
      console.error('Erro ao pausar pipeline:', error);
    },
    onSettled: () => {
      setActionLoading(null);
    }
  });

  const deleteMutation = useMutation({
    mutationFn: pipelineApi.deletePipeline,
    onSuccess: () => {
      toast.success('Pipeline excluído com sucesso');
      queryClient.invalidateQueries({ queryKey: ['pipelines'] });
    },
    onError: (error) => {
      toast.error('Erro ao excluir pipeline');
      console.error('Erro ao excluir pipeline:', error);
    }
  });

  // Handlers
  const handleStart = (id: string) => {
    if (!canExecute) {
      toast.error('Sem permissão para executar pipelines');
      return;
    }
    startMutation.mutate(id);
  };

  const handleStop = (id: string) => {
    if (!canExecute) {
      toast.error('Sem permissão para executar pipelines');
      return;
    }
    stopMutation.mutate(id);
  };

  const handlePause = (id: string) => {
    if (!canExecute) {
      toast.error('Sem permissão para executar pipelines');
      return;
    }
    pauseMutation.mutate(id);
  };

  const handleDelete = (id: string) => {
    if (!canDelete) {
      toast.error('Sem permissão para excluir pipelines');
      return;
    }

    if (window.confirm('Tem certeza que deseja excluir este pipeline?')) {
      deleteMutation.mutate(id);
    }
  };

  const handleEdit = (id: string) => {
    if (!canEdit) {
      toast.error('Sem permissão para editar pipelines');
      return;
    }
    navigate(`/pipeline-builder?id=${id}`);
  };

  const handleCreateNew = () => {
    if (!canCreate) {
      toast.error('Sem permissão para criar pipelines');
      return;
    }
    navigate('/pipeline-builder');
  };

  const handleRefresh = () => {
    toast.success('Atualizando lista de pipelines...');
    refetch();
  };

  // Loading state
  if (isLoading) {
    return (
      <div className="p-6">
        <div className="flex items-center justify-center h-64">
          <Loading size="lg" />
        </div>
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div className="p-6">
        <div className="text-center py-12">
          <AlertTriangle className="w-12 h-12 text-red-500 mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-gray-900 mb-2">Erro ao carregar pipelines</h2>
          <p className="text-gray-600 mb-4">
            Não foi possível carregar a lista de pipelines. Verifique sua conexão.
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
          <h1 className="text-2xl font-bold text-gray-900">Pipelines de IA</h1>
          <p className="text-gray-600">
            Gerencie e monitore seus pipelines de visão computacional
          </p>
        </div>
        
        <div className="flex gap-3">
          <Button
            variant="secondary"
            onClick={handleRefresh}
            disabled={isLoading}
            className="flex items-center gap-2"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
            Atualizar
          </Button>
          
          {canCreate && (
            <Button
              variant="primary"
              onClick={handleCreateNew}
              className="flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              Novo Pipeline
            </Button>
          )}
        </div>
      </div>

      {/* Stats */}
      <PipelineStats pipelines={pipelines} />

      {/* Pipelines List */}
      {pipelines.length === 0 ? (
        <Card className="p-12">
          <div className="text-center">
            <Monitor className="w-16 h-16 text-gray-300 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">
              Nenhum pipeline encontrado
            </h3>
            <p className="text-gray-600 mb-6">
              Comece criando seu primeiro pipeline de visão computacional
            </p>
            {canCreate && (
              <Button
                variant="primary"
                onClick={handleCreateNew}
                className="flex items-center gap-2 mx-auto"
              >
                <Plus className="w-4 h-4" />
                Criar Primeiro Pipeline
              </Button>
            )}
          </div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
          {pipelines.map((pipeline) => (
            <PipelineCard
              key={pipeline.id}
              pipeline={pipeline}
              onStart={handleStart}
              onStop={handleStop}
              onPause={handlePause}
              onDelete={handleDelete}
              onEdit={handleEdit}
              isActionLoading={actionLoading === pipeline.id}
            />
          ))}
        </div>
      )}
    </div>
  );
};