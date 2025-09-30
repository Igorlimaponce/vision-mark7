import { useState, useEffect, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { 
  Save, 
  ArrowLeft, 
  Play, 
  CheckCircle, 
  AlertTriangle,
  Loader
} from 'lucide-react';
import { Button } from '../components/common/Button';
import { Card } from '../components/common/Card';
import { Loading } from '../components/common/Loading';
import { usePipelineDetails } from '../hooks/usePipelineDetails';
import { usePipelineBuilder } from '../hooks/usePipelineBuilder';
import { usePipelineCrud } from '../hooks/usePipelineCrud';
import { usePipelineExecution } from '../hooks/usePipelineExecution';
import toast from 'react-hot-toast';
import type { Pipeline } from '../types/pipeline';

/**
 * Componente para criação/edição de pipelines
 */
export const PipelineEditorPage = () => {
  const navigate = useNavigate();
  const { pipelineId } = useParams<{ pipelineId: string }>();
  const isEdit = Boolean(pipelineId);
  
  // Estados
  const [isSaving, setIsSaving] = useState(false);
  const canSave = true; // Por padrão, permitir salvar
  const canExecute = true; // Por padrão, permitir executar

  // Hooks para gerenciamento de pipeline
  const { pipeline: existingPipeline, isLoading: isLoadingPipeline } = 
    usePipelineDetails({ 
      pipelineId: pipelineId || '', 
      autoFetch: isEdit 
    });
    
  const pipelineCrud = usePipelineCrud();
  const pipelineExecution = usePipelineExecution();
  
  // Inicializar o builder com o pipeline existente quando estiver disponível
  const { 
    pipeline,
    setPipeline,
    savePipeline: saveBuilderState,
    hasUnsavedChanges,
    validatePipeline: validateBuilderPipeline,
  } = usePipelineBuilder(existingPipeline || undefined);

  // Atualizar o builder quando o pipeline for carregado
  useEffect(() => {
    if (isEdit && existingPipeline) {
      setPipeline(existingPipeline);
    }
  }, [isEdit, existingPipeline, setPipeline]);

  // Função para salvar o pipeline
  const savePipeline = useCallback(async () => {
    if (!canSave) {
      toast.error("Você não tem permissão para salvar pipelines");
      return;
    }

    // Validar pipeline antes de salvar
    const validation = validateBuilderPipeline();
    if (!validation.isValid) {
      toast.error(`Pipeline inválido: ${validation.errors.join(', ')}`);
      return;
    }

    try {
      setIsSaving(true);

      // Validar no backend
      const backendValidation = await pipelineCrud.validatePipeline(pipeline);
      if (!backendValidation.valid) {
        toast.error(`Validação do pipeline falhou: ${backendValidation.errors?.join(', ')}`);
        return;
      }

      // Salvar localmente primeiro
      await saveBuilderState();

      // Salvar no backend
      if (isEdit && pipelineId) {
        await pipelineCrud.updatePipeline(pipelineId, pipeline);
        toast.success("Pipeline atualizado com sucesso");
      } else {
        const newPipeline = await pipelineCrud.createPipeline(pipeline as Omit<Pipeline, 'id'>);
        toast.success("Pipeline criado com sucesso");
        
        // Navegar para a página de edição do novo pipeline
        navigate(`/pipelines/edit/${newPipeline.id}`, { replace: true });
      }

    } catch (err) {
      toast.error("Erro ao salvar pipeline");
      console.error("Erro ao salvar pipeline:", err);
    } finally {
      setIsSaving(false);
    }
  }, [
    canSave, 
    validateBuilderPipeline, 
    pipelineCrud, 
    pipeline, 
    saveBuilderState, 
    isEdit, 
    pipelineId, 
    navigate
  ]);

  // Função para implantar o pipeline
  const deployPipeline = useCallback(async () => {
    if (!isEdit || !pipelineId) {
      toast.error("Salve o pipeline antes de implantar");
      return;
    }

    if (!canExecute) {
      toast.error("Você não tem permissão para executar pipelines");
      return;
    }

    try {
      await pipelineExecution.deployPipeline(pipelineId);
      toast.success("Pipeline implantado com sucesso");
    } catch (err) {
      toast.error("Erro ao implantar pipeline");
      console.error("Erro ao implantar pipeline:", err);
    }
  }, [isEdit, pipelineId, canExecute, pipelineExecution]);

  // Navegar de volta para a lista de pipelines
  const handleBack = () => {
    if (hasUnsavedChanges) {
      const confirm = window.confirm("Há alterações não salvas. Deseja realmente sair?");
      if (!confirm) return;
    }
    navigate('/pipelines');
  };

  if (isEdit && isLoadingPipeline) {
    return (
      <div className="container mx-auto px-4 py-12 flex justify-center">
        <Loading size="lg" />
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-6">
      {/* Header */}
      <div className="flex justify-between items-center mb-6">
        <div className="flex items-center gap-4">
          <Button
            variant="secondary"
            onClick={handleBack}
            className="p-2"
          >
            <ArrowLeft className="w-5 h-5" />
          </Button>
          
          <div>
            <h1 className="text-2xl font-bold text-gray-900">
              {isEdit ? 'Editar Pipeline' : 'Criar Novo Pipeline'}
            </h1>
            <p className="text-gray-600">
              {isEdit 
                ? 'Modifique os nós e configurações do pipeline' 
                : 'Configure um novo pipeline de processamento'
              }
            </p>
          </div>
        </div>
        
        <div className="flex items-center gap-3">
          {isEdit && canExecute && (
            <Button
              variant="secondary"
              onClick={deployPipeline}
              disabled={pipelineExecution.isDeploying || isSaving}
              className="flex items-center gap-2"
            >
              {pipelineExecution.isDeploying ? (
                <Loader className="w-4 h-4 animate-spin" />
              ) : (
                <Play className="w-4 h-4" />
              )}
              Implantar
            </Button>
          )}
          
          <Button
            variant="primary"
            onClick={savePipeline}
            disabled={isSaving || !canSave}
            className="flex items-center gap-2"
          >
            {isSaving ? (
              <Loader className="w-4 h-4 animate-spin" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            Salvar
          </Button>
        </div>
      </div>
      
      {/* Pipeline metadata */}
      <Card className="p-6 mb-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Nome do Pipeline
            </label>
            <input
              type="text"
              className="w-full px-3 py-2 border rounded-md"
              value={pipeline.name}
              onChange={(e) => setPipeline(prev => ({ ...prev, name: e.target.value }))}
            />
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Status
            </label>
            <div className="flex items-center gap-2">
              {pipeline.status === 'running' ? (
                <>
                  <CheckCircle className="w-4 h-4 text-green-500" />
                  <span className="text-green-600 font-medium">Em execução</span>
                </>
              ) : pipeline.status === 'error' ? (
                <>
                  <AlertTriangle className="w-4 h-4 text-red-500" />
                  <span className="text-red-600 font-medium">Erro</span>
                </>
              ) : (
                <>
                  <span className="w-3 h-3 rounded-full bg-gray-300" />
                  <span className="text-gray-600">Parado</span>
                </>
              )}
            </div>
          </div>
          
          <div className="md:col-span-2">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Descrição
            </label>
            <textarea
              className="w-full px-3 py-2 border rounded-md"
              rows={3}
              value={pipeline.description}
              onChange={(e) => setPipeline(prev => ({ ...prev, description: e.target.value }))}
            />
          </div>
        </div>
      </Card>
      
      {/* Pipeline Builder - Aqui seria importado o componente de construção visual */}
      <Card className="p-6 mb-6">
        {/* Placeholder para o editor visual de pipelines */}
        <div className="bg-gray-50 p-8 text-center rounded border-2 border-dashed border-gray-300">
          <p className="text-gray-600">
            Componente de Editor de Pipelines
          </p>
          <p className="text-sm text-gray-400 mt-2">
            Aqui será implementada a interface de arrastar e soltar para construção do pipeline
          </p>
        </div>
      </Card>
      
      {/* Pipeline Configuration */}
      <Card className="p-6">
        <h3 className="text-lg font-medium text-gray-900 mb-4">
          Configurações
        </h3>
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              FPS
            </label>
            <input
              type="number"
              className="w-full px-3 py-2 border rounded-md"
              value={pipeline.config?.fps || 30}
              onChange={(e) => setPipeline(prev => ({ 
                ...prev, 
                config: { 
                  ...prev.config, 
                  fps: Number(e.target.value) 
                } 
              }))}
            />
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Resolução
            </label>
            <select
              className="w-full px-3 py-2 border rounded-md"
              value={pipeline.config?.resolution || '1920x1080'}
              onChange={(e) => setPipeline(prev => ({ 
                ...prev, 
                config: { 
                  ...prev.config, 
                  resolution: e.target.value 
                } 
              }))}
            >
              <option value="1280x720">1280x720 (HD)</option>
              <option value="1920x1080">1920x1080 (Full HD)</option>
              <option value="2560x1440">2560x1440 (2K)</option>
              <option value="3840x2160">3840x2160 (4K)</option>
            </select>
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Buffer (frames)
            </label>
            <input
              type="number"
              className="w-full px-3 py-2 border rounded-md"
              value={pipeline.config?.bufferSize || 10}
              onChange={(e) => setPipeline(prev => ({ 
                ...prev, 
                config: { 
                  ...prev.config, 
                  bufferSize: Number(e.target.value) 
                } 
              }))}
            />
          </div>
          
          <div className="flex items-center">
            <input
              type="checkbox"
              id="autoStart"
              checked={pipeline.config?.autoStart || false}
              onChange={(e) => setPipeline(prev => ({ 
                ...prev, 
                config: { 
                  ...prev.config, 
                  autoStart: e.target.checked 
                } 
              }))}
              className="mr-2"
            />
            <label htmlFor="autoStart" className="text-sm font-medium text-gray-700">
              Iniciar automaticamente ao implantar
            </label>
          </div>
        </div>
      </Card>
    </div>
  );
};

export default PipelineEditorPage;