"""
Biblioteca comum para o Vision Mark 7 - AIOS v2.0

Este pacote contém modelos compartilhados, utilitários e interfaces comuns
usadas pelos serviços backend-api e ai-service.
"""

__version__ = "0.1.0"
__author__ = "Vision Mark 7 Team"

# Exportar classes e funções principais para facilitar o import
from aios_common.db.base import Base, TimestampMixin, OrganizationMixin, UUIDMixin, SoftDeleteMixin, AuditMixin
from aios_common.schemas import (
    DeviceBase, DeviceCreate, DeviceUpdate, DeviceInDB,
    PipelineBase, PipelineCreate, PipelineUpdate, PipelineInDB,
    EventBase, EventCreate, EventInDB,
    OrganizationBase, OrganizationCreate, OrganizationInDB
)
from aios_common.utils.validators import (
    validate_ip_address, validate_rtsp_url, validate_polygon,
    validate_timerange, validate_cron_expression, validate_jsonb_data
)

# Interface para componentes de pipeline
class PipelineComponent:
    """Interface base para componentes de pipeline"""
    
    def process(self, input_data):
        """
        Método para processar dados de entrada
        
        Args:
            input_data: Dados de entrada para processamento
            
        Returns:
            Dados processados
        """
        raise NotImplementedError("Subclasses devem implementar o método process")
        
    def validate(self, config):
        """
        Método para validar configuração do componente
        
        Args:
            config: Dicionário de configuração
            
        Returns:
            bool: True se a configuração for válida
            
        Raises:
            ValueError: Se a configuração for inválida
        """
        raise NotImplementedError("Subclasses devem implementar o método validate")
