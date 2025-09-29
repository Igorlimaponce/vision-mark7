# Schema Pydantic para Event - modelo de domínio para eventos gerados pelo ai-service
from datetime import datetime
from typing import Dict, Optional, Any, List, Union
from pydantic import BaseModel, Field, validator, UUID4
from uuid import UUID


class BoundingBox(BaseModel):
    """Estrutura para representar um bounding box"""
    x: int = Field(..., ge=0, description="Coordenada X do canto superior esquerdo")
    y: int = Field(..., ge=0, description="Coordenada Y do canto superior esquerdo")
    width: int = Field(..., gt=0, description="Largura do bounding box")
    height: int = Field(..., gt=0, description="Altura do bounding box")


class DetectedObject(BaseModel):
    """Estrutura para objetos detectados em um evento"""
    class_name: str = Field(..., description="Classe do objeto detectado (pessoa, veículo, etc)")
    confidence: float = Field(..., ge=0, le=1, description="Confiança da detecção (0-1)")
    bounding_box: BoundingBox = Field(..., description="Coordenadas do bounding box")
    tracking_id: Optional[str] = Field(None, description="ID de rastreamento do objeto (se aplicável)")


class EventBase(BaseModel):
    """Modelo base para todos os schemas de evento"""
    event_type: str = Field(..., description="Tipo do evento (detecção, movimento, etc)")
    severity: str = Field(..., description="Severidade do evento (info, warning, error, critical)")
    message: str = Field(..., min_length=3, description="Mensagem descritiva do evento")
    details: Optional[Dict[str, Any]] = Field(None, description="Detalhes adicionais do evento em formato JSON")
    
    @validator("severity")
    def validate_severity(cls, v):
        """Validar severidade"""
        allowed = ["info", "warning", "error", "critical"]
        if v.lower() not in allowed:
            raise ValueError(f"Severidade deve ser uma das seguintes: {', '.join(allowed)}")
        return v.lower()


class EventCreate(EventBase):
    """Schema para criação de um novo evento"""
    organization_id: Optional[UUID] = Field(None, description="ID da organização")
    device_id: Optional[UUID] = Field(None, description="ID do dispositivo que gerou o evento")
    pipeline_id: Optional[UUID] = Field(None, description="ID do pipeline relacionado")
    timestamp: Optional[datetime] = Field(None, description="Data/hora do evento (se não fornecido, usa-se a hora atual)")


class Event(EventBase):
    """Schema para representação de um evento"""
    id: UUID
    organization_id: UUID
    device_id: Optional[UUID] = None
    pipeline_id: Optional[UUID] = None
    timestamp: datetime
    
    class Config:
        orm_mode = True


class EventWithDetails(Event):
    """Evento com detalhes completos e informações relacionadas"""
    details: Optional[Dict[str, Any]] = None
    device_name: Optional[str] = None
    pipeline_name: Optional[str] = None
    
    class Config:
        orm_mode = True


class EventUpdate(BaseModel):
    """Schema para atualização de um evento"""
    severity: Optional[str] = None
    message: Optional[str] = None
    details: Optional[Dict[str, Any]] = None
    acknowledged: Optional[bool] = None
    
    @validator("severity")
    def validate_severity(cls, v):
        if v is not None:
            allowed = ["info", "warning", "error", "critical"]
            if v.lower() not in allowed:
                raise ValueError(f"Severidade deve ser uma das seguintes: {', '.join(allowed)}")
            return v.lower()
        return v


class EventFilter(BaseModel):
    """Filtros para busca de eventos"""
    event_types: Optional[List[str]] = None
    severities: Optional[List[str]] = None
    device_ids: Optional[List[UUID]] = None
    pipeline_ids: Optional[List[UUID]] = None
    start_date: Optional[datetime] = None
    end_date: Optional[datetime] = None
    
    class Config:
        schema_extra = {
            "example": {
                "event_types": ["detection", "movement", "object_tracking"],
                "severities": ["warning", "error", "critical"],
                "device_ids": ["123e4567-e89b-12d3-a456-426614174000"],
                "start_date": "2023-01-01T00:00:00Z",
                "end_date": "2023-01-31T23:59:59Z"
            }
        }


class EventStats(BaseModel):
    """Estatísticas de eventos"""
    total: int
    by_severity: Dict[str, int]
    by_type: Dict[str, int]
    time_range: str
    start_time: datetime
    end_time: datetime


class EventPaginationResponse(BaseModel):
    """Resposta paginada para listagem de eventos"""
    items: List[Event]
    total: int
    page: int
    page_size: int
    pages: int
