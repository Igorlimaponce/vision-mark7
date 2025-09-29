# Schema Pydantic para Organization - modelo de domínio para multitenancy
from datetime import datetime
from typing import Dict, Optional, Any, List
from pydantic import BaseModel, Field, EmailStr, validator

class OrganizationSettings(BaseModel):
    """Configurações específicas da organização"""
    max_devices: Optional[int] = Field(None, ge=1, description="Limite máximo de dispositivos")
    max_pipelines: Optional[int] = Field(None, ge=1, description="Limite máximo de pipelines")
    retention_days: Optional[int] = Field(None, ge=1, description="Dias de retenção de eventos")
    allowed_features: Optional[List[str]] = Field(None, description="Lista de recursos disponíveis")
    notification_emails: Optional[List[str]] = Field(None, description="Emails para notificações")
    branding: Optional[Dict[str, Any]] = Field(None, description="Configurações de marca")
    
    @validator("notification_emails", each_item=True)
    def validate_email(cls, v):
        """Validar que cada item é um email válido"""
        try:
            EmailStr.validate(v)
        except Exception:
            raise ValueError(f"Email inválido: {v}")
        return v

class OrganizationBase(BaseModel):
    """Modelo base para todos os schemas de organização"""
    name: str = Field(..., min_length=1, max_length=255, description="Nome único da organização")
    display_name: Optional[str] = Field(None, max_length=255, description="Nome de exibição")
    is_active: bool = True
    settings: Optional[OrganizationSettings] = None
    
    @validator("name")
    def validate_name(cls, v):
        """Validar que o nome não contém caracteres especiais"""
        import re
        if not re.match(r'^[a-z0-9_\-]+$', v):
            raise ValueError("Nome deve conter apenas letras minúsculas, números, hífen e underscore")
        return v

class OrganizationCreate(OrganizationBase):
    """Schema para criação de uma nova organização"""
    admin_email: EmailStr = Field(..., description="Email do administrador inicial")
    admin_name: str = Field(..., min_length=1, description="Nome do administrador inicial")
    admin_password: str = Field(..., min_length=8, description="Senha do administrador")
    
    @validator("admin_password")
    def validate_password_strength(cls, v):
        """Validar força da senha"""
        if len(v) < 8:
            raise ValueError("Senha deve ter pelo menos 8 caracteres")
        if not any(char.isdigit() for char in v):
            raise ValueError("Senha deve conter pelo menos um número")
        if not any(char.isupper() for char in v):
            raise ValueError("Senha deve conter pelo menos uma letra maiúscula")
        if not any(char.islower() for char in v):
            raise ValueError("Senha deve conter pelo menos uma letra minúscula")
        return v

class OrganizationUpdate(BaseModel):
    """Schema para atualização de uma organização existente"""
    display_name: Optional[str] = None
    is_active: Optional[bool] = None
    settings: Optional[OrganizationSettings] = None
    
    class Config:
        extra = "forbid"  # Não aceitar campos não declarados

class OrganizationInDB(OrganizationBase):
    """Schema para representação completa de uma organização do banco de dados"""
    id: str
    created_at: datetime
    updated_at: datetime
    
    class Config:
        orm_mode = True

# Schema para respostas com estatísticas
class OrganizationStats(BaseModel):
    """Estatísticas de uso da organização"""
    total_devices: int
    active_devices: int
    total_pipelines: int
    active_pipelines: int
    total_events_30d: int
    storage_used_mb: float
    users_count: int

# Schema para listagem paginada
class OrganizationList(BaseModel):
    """Lista de organizações com metadados de paginação"""
    items: List[OrganizationInDB]
    total: int
    page: int
    size: int
    pages: int
