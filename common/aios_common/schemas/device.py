# Schema Pydantic para Device - modelo de domínio compartilhado entre backend e ai-service
from datetime import datetime
from typing import Dict, Optional, Any, List
from pydantic import BaseModel, Field, validator, HttpUrl


class DeviceBase(BaseModel):
    """Modelo base para todos os schemas de dispositivo"""
    name: str = Field(..., min_length=1, max_length=255, description="Nome do dispositivo")
    device_type: str = Field(..., description="Tipo de dispositivo (camera, sensor, etc)")
    rtsp_url: Optional[str] = Field(None, description="URL RTSP para câmeras")
    location: Optional[str] = Field(None, description="Localização física do dispositivo")
    device_data: Optional[Dict[str, Any]] = Field(None, description="Metadados adicionais do dispositivo")


class DeviceCreate(DeviceBase):
    """Schema para criação de um novo dispositivo"""
    organization_id: str = Field(..., description="ID da organização à qual o dispositivo pertence")
    
    @validator('rtsp_url')
    def validate_rtsp_url(cls, v, values):
        """Validar URL RTSP apenas para dispositivos do tipo camera"""
        if values.get('device_type') == 'camera' and not v:
            raise ValueError('RTSP URL é obrigatória para dispositivos do tipo câmera')
        return v


class DeviceUpdate(BaseModel):
    """Schema para atualização de um dispositivo existente"""
    name: Optional[str] = Field(None, min_length=1, max_length=255)
    device_type: Optional[str] = None
    rtsp_url: Optional[str] = None
    status: Optional[str] = None
    location: Optional[str] = None
    device_data: Optional[Dict[str, Any]] = None
    
    class Config:
        extra = "forbid"  # Não aceitar campos não declarados


class DeviceInDB(DeviceBase):
    """Schema para representação completa de um dispositivo do banco de dados"""
    id: str
    organization_id: str
    status: str
    last_seen: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime
    is_deleted: bool = False
    deleted_at: Optional[datetime] = None
    
    class Config:
        orm_mode = True  # Para converter automaticamente de objetos SQLAlchemy


# Schema adicional para resposta de API
class DeviceWithStatus(DeviceInDB):
    """Schema com informações extras de status para UI"""
    connection_status: str = Field(..., description="Status da conexão: connected, disconnected, unstable")
    online_time: Optional[int] = Field(None, description="Tempo online em segundos")
    health_score: Optional[float] = Field(None, ge=0, le=100, description="Pontuação de saúde do dispositivo (0-100)")


# Schema para listagem com paginação
class DeviceList(BaseModel):
    """Lista de dispositivos com metadados de paginação"""
    items: List[DeviceInDB]
    total: int
    page: int
    size: int
    pages: int
