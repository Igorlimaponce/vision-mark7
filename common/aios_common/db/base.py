from datetime import datetime
from typing import Any, Dict, Optional
from sqlalchemy import Column, DateTime, String, Boolean, ForeignKey
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.sql import func
from uuid import uuid4

# Base declarativa para os modelos SQLAlchemy
Base = declarative_base()

# Mixin para campos comuns em todos os modelos
class TimestampMixin:
    """Mixin para adicionar campos de timestamp (created_at, updated_at) em todos os modelos"""
    created_at = Column(DateTime(timezone=True), default=func.now(), nullable=False)
    updated_at = Column(DateTime(timezone=True), default=func.now(), onupdate=func.now(), nullable=False)

class SoftDeleteMixin:
    """Mixin para implementar soft delete em modelos que requerem essa funcionalidade"""
    deleted_at = Column(DateTime(timezone=True), nullable=True)
    is_deleted = Column(Boolean, default=False, nullable=False)
    
    def soft_delete(self) -> None:
        """Marca o registro como excluído sem remover do banco de dados"""
        self.deleted_at = datetime.now()
        self.is_deleted = True

class OrganizationMixin:
    """Mixin para adicionar relacionamento com organização para multi-tenancy"""
    organization_id = Column(String, ForeignKey("organizations.id"), nullable=False, index=True)

class UUIDMixin:
    """Mixin para adicionar um ID UUID como chave primária"""
    id = Column(String, primary_key=True, default=lambda: str(uuid4()))

class AuditMixin:
    """Mixin para rastreamento de auditoria"""
    created_by = Column(String, nullable=True)
    updated_by = Column(String, nullable=True)
