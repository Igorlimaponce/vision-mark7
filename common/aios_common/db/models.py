from datetime import datetime
from typing import Any, Dict, List, Optional
from sqlalchemy import Column, DateTime, String, Boolean, Integer, Float, ForeignKey, JSON, Enum, Text
from sqlalchemy.orm import relationship
import enum

from aios_common.db.base import Base, UUIDMixin, TimestampMixin, OrganizationMixin, SoftDeleteMixin, AuditMixin

class EventSeverity(str, enum.Enum):
    """Níveis de severidade para eventos"""
    INFO = "info"
    WARNING = "warning"
    ERROR = "error"
    CRITICAL = "critical"

class DeviceStatus(str, enum.Enum):
    """Status possíveis para dispositivos"""
    ONLINE = "online"
    OFFLINE = "offline"
    WARNING = "warning"
    ERROR = "error"
    MAINTENANCE = "maintenance"

class PipelineStatus(str, enum.Enum):
    """Status possíveis para pipelines"""
    CREATED = "created"
    RUNNING = "running"
    STOPPED = "stopped"
    PAUSED = "paused"
    ERROR = "error"

class Organization(Base, UUIDMixin, TimestampMixin):
    """Tabela de Organizações para multi-tenancy"""
    __tablename__ = "organizations"
    
    name = Column(String(255), nullable=False, index=True)
    display_name = Column(String(255), nullable=True)
    is_active = Column(Boolean, default=True, nullable=False)
    settings = Column(JSON, nullable=True)
    
    # Relacionamentos
    devices = relationship("Device", back_populates="organization", cascade="all, delete-orphan")
    pipelines = relationship("Pipeline", back_populates="organization", cascade="all, delete-orphan")
    events = relationship("Event", back_populates="organization", cascade="all, delete-orphan")
    users = relationship("User", back_populates="organization", cascade="all, delete-orphan")
    
    def __repr__(self) -> str:
        return f"<Organization {self.name}>"

class User(Base, UUIDMixin, TimestampMixin, OrganizationMixin, SoftDeleteMixin):
    """Tabela de Usuários"""
    __tablename__ = "users"
    
    email = Column(String(255), nullable=False, unique=True, index=True)
    hashed_password = Column(String(255), nullable=False)
    full_name = Column(String(255), nullable=True)
    is_superuser = Column(Boolean, default=False, nullable=False)
    role = Column(Enum("admin", "operator", "viewer", name="user_roles"), nullable=False, default="viewer")
    is_active = Column(Boolean, default=True, nullable=False)
    last_login = Column(DateTime(timezone=True), nullable=True)
    
    # Relacionamentos
    organization = relationship("Organization", back_populates="users")
    
    def __repr__(self) -> str:
        return f"<User {self.email}>"

class Device(Base, UUIDMixin, TimestampMixin, OrganizationMixin, SoftDeleteMixin):
    """Tabela de Dispositivos (câmeras e sensores)"""
    __tablename__ = "devices"
    
    name = Column(String(255), nullable=False, index=True)
    device_type = Column(String(50), nullable=False)
    status = Column(Enum(DeviceStatus), default=DeviceStatus.OFFLINE, nullable=False)
    rtsp_url = Column(String(255), nullable=True)
    location = Column(String(255), nullable=True)
    device_data = Column(JSON, nullable=True)  # Dados extras específicos do dispositivo
    last_seen = Column(DateTime(timezone=True), nullable=True)
    
    # Relacionamentos
    organization = relationship("Organization", back_populates="devices")
    events = relationship("Event", back_populates="device", cascade="all, delete-orphan")
    
    def __repr__(self) -> str:
        return f"<Device {self.name} ({self.device_type})>"

class Pipeline(Base, UUIDMixin, TimestampMixin, OrganizationMixin, SoftDeleteMixin, AuditMixin):
    """Tabela de Pipelines de processamento de vídeo"""
    __tablename__ = "pipelines"
    
    name = Column(String(255), nullable=False, index=True)
    description = Column(Text, nullable=True)
    nodes = Column(JSON, nullable=False)  # Estrutura JSON dos nós do pipeline
    edges = Column(JSON, nullable=False)  # Estrutura JSON das conexões entre nós
    config = Column(JSON, nullable=False)  # Configurações gerais do pipeline
    status = Column(Enum(PipelineStatus), default=PipelineStatus.CREATED, nullable=False)
    is_active = Column(Boolean, default=False, nullable=False)
    
    # Relacionamentos
    organization = relationship("Organization", back_populates="pipelines")
    executions = relationship("PipelineExecution", back_populates="pipeline", cascade="all, delete-orphan")
    events = relationship("Event", back_populates="pipeline", cascade="all, delete-orphan")
    
    def __repr__(self) -> str:
        return f"<Pipeline {self.name} ({self.status})>"

class PipelineExecution(Base, UUIDMixin, TimestampMixin):
    """Tabela de execuções de Pipelines"""
    __tablename__ = "pipeline_executions"
    
    pipeline_id = Column(String, ForeignKey("pipelines.id"), nullable=False, index=True)
    status = Column(String(50), nullable=False)
    started_at = Column(DateTime(timezone=True), nullable=False)
    ended_at = Column(DateTime(timezone=True), nullable=True)
    execution_time = Column(Float, nullable=True)  # Tempo de execução em segundos
    error_message = Column(Text, nullable=True)
    results = Column(JSON, nullable=True)  # Resultados da execução em formato JSON
    
    # Relacionamentos
    pipeline = relationship("Pipeline", back_populates="executions")
    
    def __repr__(self) -> str:
        return f"<PipelineExecution {self.id} ({self.status})>"

class Event(Base, UUIDMixin, TimestampMixin, OrganizationMixin):
    """Tabela de Eventos gerados pela IA"""
    __tablename__ = "events"
    
    event_type = Column(String(50), nullable=False, index=True)
    device_id = Column(String, ForeignKey("devices.id"), nullable=True, index=True)
    pipeline_id = Column(String, ForeignKey("pipelines.id"), nullable=True, index=True)
    severity = Column(Enum(EventSeverity), default=EventSeverity.INFO, nullable=False, index=True)
    message = Column(Text, nullable=False)
    details = Column(JSON, nullable=True)  # Detalhes adicionais do evento em formato JSON
    timestamp = Column(DateTime(timezone=True), nullable=False, index=True)
    acknowledged = Column(Boolean, default=False, nullable=False)
    acknowledged_by = Column(String, ForeignKey("users.id"), nullable=True)
    acknowledged_at = Column(DateTime(timezone=True), nullable=True)
    
    # Relacionamentos
    organization = relationship("Organization", back_populates="events")
    device = relationship("Device", back_populates="events")
    pipeline = relationship("Pipeline", back_populates="events")
    
    def __repr__(self) -> str:
        return f"<Event {self.event_type} ({self.severity})>"

class Settings(Base, UUIDMixin, TimestampMixin, OrganizationMixin):
    """Tabela de configurações globais do sistema"""
    __tablename__ = "settings"
    
    key = Column(String(255), nullable=False, unique=True, index=True)
    value = Column(JSON, nullable=True)
    description = Column(Text, nullable=True)
    
    def __repr__(self) -> str:
        return f"<Setting {self.key}>"
