# Schema Pydantic para Pipeline - modelo de domínio com estrutura complexa de nós e arestas
from datetime import datetime
from enum import Enum
from typing import Dict, Optional, Any, List, Union
from pydantic import BaseModel, Field, validator, root_validator

# Enums para tipos de nós e status
class NodeCategory(str, Enum):
    INPUT = "input"
    PROCESSING = "processing"
    ANALYTICS = "analytics"
    OUTPUT = "output"

class NodePosition(BaseModel):
    """Posição do nó no canvas"""
    x: float
    y: float

class NodeInput(BaseModel):
    """Definição de uma entrada de nó"""
    id: str
    type: str = Field(..., description="Tipo de dados aceitos por esta entrada")
    label: str = Field(..., description="Rótulo para a interface do usuário")
    required: bool = True
    
class NodeOutput(BaseModel):
    """Definição de uma saída de nó"""
    id: str
    type: str = Field(..., description="Tipo de dados produzidos por esta saída")
    label: str = Field(..., description="Rótulo para a interface do usuário")

class NodeConfig(BaseModel):
    """Configuração genérica de um nó"""
    __root__: Dict[str, Any] = Field(default_factory=dict)
    
class NodeConnection(BaseModel):
    """Conexão entre dois nós"""
    id: str
    source_node: str = Field(..., description="ID do nó de origem")
    source_handle: str = Field(..., description="ID do handle de saída no nó de origem")
    target_node: str = Field(..., description="ID do nó de destino")
    target_handle: str = Field(..., description="ID do handle de entrada no nó de destino")

class PipelineNode(BaseModel):
    """Representação de um nó no pipeline"""
    id: str
    type: str = Field(..., description="Tipo do nó (video_source, object_detector, etc)")
    custom_name: str = Field(..., description="Nome customizado pelo usuário")
    category: NodeCategory
    position: NodePosition
    inputs: List[NodeInput] = Field(default_factory=list)
    outputs: List[NodeOutput] = Field(default_factory=list)
    config: Dict[str, Any] = Field(default_factory=dict)
    
    @validator("custom_name")
    def validate_custom_name(cls, v):
        if not v or len(v.strip()) == 0:
            raise ValueError("Nome customizado não pode ser vazio")
        return v

class PipelineConfig(BaseModel):
    """Configurações gerais do pipeline"""
    fps: Optional[int] = Field(None, ge=1, le=60, description="Taxa de quadros por segundo")
    resolution: Optional[str] = Field(None, description="Resolução do pipeline (ex: 1920x1080)")
    buffer_size: Optional[int] = Field(None, ge=1, description="Tamanho do buffer em quadros")
    auto_start: bool = Field(False, description="Se o pipeline deve iniciar automaticamente")
    timeout: Optional[int] = Field(None, description="Tempo limite de execução em segundos")
    schedule: Optional[Dict[str, Any]] = Field(None, description="Agendamento do pipeline")
    throttling: Optional[Dict[str, Any]] = Field(None, description="Configurações de limitação")

class PipelineBase(BaseModel):
    """Modelo base para todos os schemas de pipeline"""
    name: str = Field(..., min_length=1, max_length=255, description="Nome do pipeline")
    description: Optional[str] = Field(None, description="Descrição do pipeline")
    nodes: List[PipelineNode] = Field(..., description="Lista de nós do pipeline")
    connections: List[NodeConnection] = Field(..., description="Lista de conexões entre nós")
    config: PipelineConfig = Field(default_factory=PipelineConfig, description="Configurações gerais")
    
    @root_validator
    def validate_pipeline_structure(cls, values):
        """Validar estrutura básica do pipeline"""
        nodes = values.get("nodes", [])
        connections = values.get("connections", [])
        
        # Verificar se o pipeline tem pelo menos um nó
        if not nodes:
            raise ValueError("Pipeline deve ter pelo menos um nó")
            
        # Verificar se tem pelo menos um nó de entrada
        if not any(n.category == NodeCategory.INPUT for n in nodes):
            raise ValueError("Pipeline deve ter pelo menos um nó de entrada")
            
        # Verificar se as conexões referenciam nós existentes
        node_ids = {n.id for n in nodes}
        for conn in connections:
            if conn.source_node not in node_ids:
                raise ValueError(f"Conexão referencia um nó de origem inexistente: {conn.source_node}")
            if conn.target_node not in node_ids:
                raise ValueError(f"Conexão referencia um nó de destino inexistente: {conn.target_node}")
                
        return values

class PipelineCreate(PipelineBase):
    """Schema para criação de um novo pipeline"""
    organization_id: str = Field(..., description="ID da organização à qual o pipeline pertence")

class PipelineUpdate(BaseModel):
    """Schema para atualização de um pipeline existente"""
    name: Optional[str] = Field(None, min_length=1, max_length=255)
    description: Optional[str] = None
    nodes: Optional[List[PipelineNode]] = None
    connections: Optional[List[NodeConnection]] = None
    config: Optional[PipelineConfig] = None
    is_active: Optional[bool] = None
    
    class Config:
        extra = "forbid"  # Não aceitar campos não declarados

class PipelineStatus(str, Enum):
    """Status possíveis de um pipeline"""
    CREATED = "created"
    RUNNING = "running"
    STOPPED = "stopped"
    PAUSED = "paused"
    ERROR = "error"

class PipelineInDB(PipelineBase):
    """Schema para representação completa de um pipeline do banco de dados"""
    id: str
    organization_id: str
    status: PipelineStatus = PipelineStatus.CREATED
    is_active: bool = False
    created_at: datetime
    updated_at: datetime
    created_by: Optional[str] = None
    updated_by: Optional[str] = None
    
    class Config:
        orm_mode = True

# Schema para resultados de execução do pipeline
class NodeExecutionResult(BaseModel):
    """Resultados de execução de um nó"""
    node_id: str
    success: bool
    data: Optional[Any] = None
    error: Optional[str] = None
    execution_time: float  # em segundos
    timestamp: datetime

class PipelineExecutionResult(BaseModel):
    """Resultados completos da execução de um pipeline"""
    pipeline_id: str
    execution_id: str
    success: bool
    results: List[NodeExecutionResult]
    total_execution_time: float  # em segundos
    timestamp: datetime
    
# Schema para listagem paginada
class PipelineList(BaseModel):
    """Lista de pipelines com metadados de paginação"""
    items: List[PipelineInDB]
    total: int
    page: int
    size: int
    pages: int
