import { useState, useEffect } from 'react';
import { Play, Pause, Square, Plus, Monitor, AlertTriangle, CheckCircle, Clock, Edit, Trash2, RefreshCw, Search } from 'lucide-react';
import { Card } from '../components/common/Card';
import { Button } from '../components/common/Button';
import { Loading } from '../components/common/Loading';
import { useAuth } from '../hooks/useAuth';

import { usePipelines } from '../hooks/usePipelines';
import { usePipelineExecution } from '../hooks/usePipelineExecution';
import { deletePipeline as removePipeline } from '../services/pipelines';
import type { Pipeline } from '../types/pipeline';
import toast from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';

interface PipelineCardProps {
  pipeline: Pipeline;
  onStart: (id: string) => void;
  onStop: (id: string) => void;
  onDelete: (id: string) => void;
  onEdit: (id: string) => void;
  isActionLoading: boolean;
}

const PipelineCard = ({ 
  pipeline, 
  onStart, 
  onStop, 
  onDelete, 
  onEdit, 
  isActionLoading 
}: PipelineCardProps) => {
  const getStatusColor = (status: string) => {
    switch (status) {
      case 'running':
        return 'bg-green-100 text-green-800';
      case 'stopped':
        return 'bg-gray-100 text-gray-800';
      case 'error':
        return 'bg-red-100 text-red-800';
      case 'paused':
        return 'bg-yellow-100 text-yellow-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'running':
        return <CheckCircle className="w-4 h-4" />;
      case 'stopped':
        return <Clock className="w-4 h-4" />;
      case 'error':
        return <AlertTriangle className="w-4 h-4" />;
      case 'paused':
        return <Pause className="w-4 h-4" />;
      default:
        return <Clock className="w-4 h-4" />;
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'running':
        return 'Em execução';
      case 'stopped':
        return 'Parado';
      case 'error':
        return 'Erro';
      case 'paused':
        return 'Pausado';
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
            variant="danger"
            size="sm"
            onClick={() => onDelete(pipeline.id)}
            className="p-2"
            disabled={isActionLoading}
          >
            <Trash2 className="w-4 h-4" />
          </Button>
        </div>
      </div>
      
      <div className="flex justify-end gap-2">
        {pipeline.status === 'running' || pipeline.status === 'paused' ? (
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
        ) : (
          <Button 
            variant="primary"
            size="sm"
            onClick={() => onStart(pipeline.id)}
            disabled={isActionLoading || pipeline.status === 'error'}
            className="flex items-center gap-1"
          >
            <Play className="w-4 h-4" />
            Iniciar
          </Button>
        )}
      </div>
    </Card>
  );
};

const PipelineStats = ({ pipelines }: { pipelines: Pipeline[] }) => {
  const stats = {
    total: pipelines.length,
    running: pipelines.filter(p => p.status === 'running').length,
    stopped: pipelines.filter(p => p.status === 'stopped').length,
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
            <p className="text-2xl font-bold text-green-600">{stats.running}</p>
          </div>
          <CheckCircle className="w-8 h-8 text-green-500" />
        </div>
      </Card>
      
      <Card className="p-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-gray-600">Inativos</p>
            <p className="text-2xl font-bold text-gray-600">{stats.stopped}</p>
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

export const PipelinesPage = () => {
  const navigate = useNavigate();
  const { hasPermission } = useAuth();
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string | undefined>(undefined);
  
  // Usar o hook de pipelines
  const { 
    pipelines, 
    isLoading, 
    error, 
    refetch 
  } = usePipelines({
    query: searchTerm || undefined,
    status: statusFilter,
    autoFetch: true,
  });

  const pipelineExecution = usePipelineExecution();

  // Verificar permissões
  const canCreate = hasPermission('pipeline:create');
  const canDelete = hasPermission('pipeline:delete');
  const canExecute = hasPermission('pipeline:execute');

  // Lidar com erros
  useEffect(() => {
    if (error) {
      toast.error('Erro ao carregar pipelines: ' + error);
    }
  }, [error]);

  // Função para iniciar pipeline
  const handleStart = async (pipelineId: string) => {
    setActionLoading(pipelineId);
    try {
      await pipelineExecution.deployPipeline(pipelineId);
      toast.success('Pipeline iniciado com sucesso');
      refetch();
    } catch (err) {
      toast.error('Erro ao iniciar pipeline');
      console.error('Erro ao iniciar pipeline:', err);
    } finally {
      setActionLoading(null);
    }
  };

  // Função para parar pipeline
  const handleStop = async (pipelineId: string) => {
    setActionLoading(pipelineId);
    try {
      await pipelineExecution.stopPipeline(pipelineId);
      toast.success('Pipeline parado com sucesso');
      refetch();
    } catch (err) {
      toast.error('Erro ao parar pipeline');
      console.error('Erro ao parar pipeline:', err);
    } finally {
      setActionLoading(null);
    }
  };

  // Função para excluir pipeline
  const handleDelete = async (pipelineId: string) => {
    if (!window.confirm('Tem certeza que deseja excluir este pipeline?')) {
      return;
    }
    
    setActionLoading(pipelineId);
    try {
      await removePipeline(pipelineId);
      toast.success('Pipeline excluído com sucesso');
      refetch();
    } catch (err) {
      toast.error('Erro ao excluir pipeline');
      console.error('Erro ao excluir pipeline:', err);
    } finally {
      setActionLoading(null);
    }
  };

  // Função para editar pipeline
  const handleEdit = (pipelineId: string) => {
    navigate(`/pipelines/edit/${pipelineId}`);
  };

  // Função para criar novo pipeline
  const handleCreateNew = () => {
    navigate('/pipelines/create');
  };

  return (
    <div className="container mx-auto px-4 py-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Pipelines</h1>
          <p className="text-gray-600">
            Gerencie seus pipelines de processamento de vídeo e imagem
          </p>
        </div>
        
        {canCreate && (
          <Button
            variant="primary"
            onClick={handleCreateNew}
            className="mt-4 md:mt-0 flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            Criar Pipeline
          </Button>
        )}
      </div>

      {/* Filtros e busca */}
      <Card className="mb-6 p-4">
        <div className="flex flex-col md:flex-row gap-4">
          <div className="flex-1">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={18} />
              <input
                type="text"
                placeholder="Buscar pipelines..."
                className="w-full pl-10 pr-4 py-2 border rounded-lg"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          </div>
          
          <div className="flex gap-2">
            <select
              className="px-3 py-2 border rounded-lg"
              value={statusFilter || ''}
              onChange={(e) => setStatusFilter(e.target.value || undefined)}
            >
              <option value="">Todos os status</option>
              <option value="running">Em execução</option>
              <option value="stopped">Parado</option>
              <option value="error">Com erro</option>
              <option value="paused">Pausado</option>
            </select>
            
            <Button 
              variant="secondary" 
              onClick={() => refetch()}
              title="Atualizar lista"
            >
              <RefreshCw size={18} />
            </Button>
          </div>
        </div>
      </Card>
      
      {/* Stats */}
      {!isLoading && !error && pipelines.length > 0 && (
        <PipelineStats pipelines={pipelines} />
      )}
      
      {/* Loading State */}
      {isLoading && (
        <div className="flex justify-center items-center py-12">
          <Loading size="lg" />
        </div>
      )}
      
      {/* Error State */}
      {!isLoading && error && (
        <Card className="p-6">
          <div className="text-center">
            <AlertTriangle className="w-16 h-16 text-red-500 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">
              Erro ao carregar pipelines
            </h3>
            <p className="text-gray-600 mb-6">
              {error}
            </p>
            <Button
              variant="secondary"
              onClick={() => refetch()}
              className="flex items-center gap-2 mx-auto"
            >
              <RefreshCw className="w-4 h-4" />
              Tentar novamente
            </Button>
          </div>
        </Card>
      )}

      {/* Pipelines List */}
      {!isLoading && !error && pipelines.length === 0 ? (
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
      ) : !isLoading && !error && (
        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
          {pipelines.map((pipeline) => (
            <PipelineCard
              key={pipeline.id}
              pipeline={pipeline}
              onStart={canExecute ? handleStart : () => {}}
              onStop={canExecute ? handleStop : () => {}}
              onDelete={canDelete ? handleDelete : () => {}}
              onEdit={handleEdit}
              isActionLoading={actionLoading === pipeline.id}
            />
          ))}
        </div>
      )}
    </div>
  );
};

export default PipelinesPage;