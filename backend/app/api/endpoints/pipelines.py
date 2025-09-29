# api/endpoints/pipelines.py
from typing import Any, Dict, List, Optional
from fastapi import APIRouter, Depends, Path, Query, status, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from uuid import UUID
import httpx
import logging

from aios_common.db.models import Pipeline, Device, User
from aios_common.schemas.pipeline import Pipeline as PipelineSchema
from aios_common.schemas.pipeline import PipelineCreate, PipelineUpdate, PipelineWithNodes
from app.core.config import settings
from app.core.exceptions import ResourceNotFoundError, ExternalServiceError
from app.api.deps import (
    get_db, get_current_active_user, get_organization,
    common_pagination_params, optional_organization_filter
)


router = APIRouter()
logger = logging.getLogger(__name__)


@router.get("/", response_model=List[PipelineSchema])
async def list_pipelines(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
    pagination: Dict[str, int] = Depends(common_pagination_params),
    organization: Optional[Any] = Depends(optional_organization_filter),
    device_id: Optional[UUID] = None,
    status: Optional[str] = None,
    query: Optional[str] = None
) -> List[Pipeline]:
    """
    Lista todos os pipelines.
    Usuários comuns só podem ver pipelines de sua organização.
    Superusuários podem ver todos os pipelines ou filtrar por organização.
    """
    page = pagination["page"]
    page_size = pagination["page_size"]
    skip = (page - 1) * page_size
    
    # Construir a consulta base
    stmt = select(Pipeline)
    
    # Aplicar filtros de permissão
    if not current_user.is_superuser:
        # Usuários comuns só podem ver pipelines da sua organização
        stmt = stmt.where(Pipeline.organization_id == current_user.organization_id)
    elif organization:
        # Superusuários podem filtrar por organização específica
        stmt = stmt.where(Pipeline.organization_id == organization.id)
    
    # Filtrar por dispositivo
    if device_id:
        stmt = stmt.where(Pipeline.device_id == device_id)
    
    # Filtrar por status
    if status:
        stmt = stmt.where(Pipeline.status == status)
    
    # Filtrar por busca textual
    if query:
        search = f"%{query}%"
        stmt = stmt.where(Pipeline.name.ilike(search))
    
    # Aplicar paginação
    stmt = stmt.offset(skip).limit(page_size).order_by(Pipeline.updated_at.desc())
    result = await db.execute(stmt)
    pipelines = result.scalars().all()
    
    return pipelines


@router.post("/", response_model=PipelineSchema, status_code=status.HTTP_201_CREATED)
async def create_pipeline(
    pipeline_in: PipelineCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
) -> Pipeline:
    """
    Cria um novo pipeline.
    Associa automaticamente à organização do usuário atual se não for especificado.
    """
    # Definir a organização (usar a do usuário se não especificada)
    org_id = pipeline_in.organization_id or current_user.organization_id
    
    # Superusuários podem criar pipelines para qualquer organização
    # Usuários comuns só podem criar para a sua própria organização
    if not current_user.is_superuser and org_id != current_user.organization_id:
        # Obter a organização (vai lançar ForbiddenError se não tiver acesso)
        await get_organization(org_id=org_id, db=db, current_user=current_user)
    
    # Verificar se o dispositivo existe e pertence à organização correta
    if pipeline_in.device_id:
        device_result = await db.execute(
            select(Device).where(Device.id == pipeline_in.device_id)
        )
        device = device_result.scalar_one_or_none()
        
        if not device:
            raise ResourceNotFoundError(resource="device", resource_id=str(pipeline_in.device_id))
            
        if not current_user.is_superuser and device.organization_id != current_user.organization_id:
            raise ResourceNotFoundError(resource="device", resource_id=str(pipeline_in.device_id))
    
    # Criar o pipeline
    pipeline = Pipeline(
        name=pipeline_in.name,
        description=pipeline_in.description,
        status=pipeline_in.status or "draft",
        config=pipeline_in.config or {},
        nodes=pipeline_in.nodes or [],
        connections=pipeline_in.connections or [],
        device_id=pipeline_in.device_id,
        organization_id=org_id
    )
    
    db.add(pipeline)
    await db.commit()
    await db.refresh(pipeline)
    
    return pipeline


@router.get("/{pipeline_id}", response_model=PipelineWithNodes)
async def get_pipeline(
    pipeline_id: UUID = Path(..., description="ID do pipeline"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
) -> Pipeline:
    """
    Retorna detalhes de um pipeline específico.
    Usuários comuns só podem acessar pipelines de sua organização.
    """
    # Construir a consulta com base nos privilégios do usuário
    if current_user.is_superuser:
        stmt = select(Pipeline).where(Pipeline.id == pipeline_id)
    else:
        stmt = select(Pipeline).where(
            Pipeline.id == pipeline_id,
            Pipeline.organization_id == current_user.organization_id
        )
    
    result = await db.execute(stmt)
    pipeline = result.scalar_one_or_none()
    
    if not pipeline:
        raise ResourceNotFoundError(resource="pipeline", resource_id=str(pipeline_id))
        
    return pipeline


@router.put("/{pipeline_id}", response_model=PipelineSchema)
async def update_pipeline(
    pipeline_update: PipelineUpdate,
    pipeline_id: UUID = Path(..., description="ID do pipeline"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
) -> Pipeline:
    """
    Atualiza um pipeline existente.
    Usuários comuns só podem atualizar pipelines de sua organização.
    """
    # Obter o pipeline existente
    if current_user.is_superuser:
        stmt = select(Pipeline).where(Pipeline.id == pipeline_id)
    else:
        stmt = select(Pipeline).where(
            Pipeline.id == pipeline_id,
            Pipeline.organization_id == current_user.organization_id
        )
    
    result = await db.execute(stmt)
    pipeline = result.scalar_one_or_none()
    
    if not pipeline:
        raise ResourceNotFoundError(resource="pipeline", resource_id=str(pipeline_id))
    
    # Verificar dispositivo se estiver sendo atualizado
    if pipeline_update.device_id is not None and pipeline_update.device_id != pipeline.device_id:
        device_result = await db.execute(
            select(Device).where(Device.id == pipeline_update.device_id)
        )
        device = device_result.scalar_one_or_none()
        
        if not device:
            raise ResourceNotFoundError(resource="device", resource_id=str(pipeline_update.device_id))
            
        if not current_user.is_superuser and device.organization_id != current_user.organization_id:
            raise ResourceNotFoundError(resource="device", resource_id=str(pipeline_update.device_id))
    
    # Atualizar campos fornecidos
    update_data = pipeline_update.dict(exclude_unset=True)
    
    # Se tentar mudar a organização, verificar permissões
    if "organization_id" in update_data and not current_user.is_superuser:
        if update_data["organization_id"] != current_user.organization_id:
            raise ResourceNotFoundError(resource="pipeline", resource_id=str(pipeline_id))
    
    # Atualizar os campos
    for field, value in update_data.items():
        setattr(pipeline, field, value)
    
    db.add(pipeline)
    await db.commit()
    await db.refresh(pipeline)
    
    return pipeline


@router.delete("/{pipeline_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_pipeline(
    pipeline_id: UUID = Path(..., description="ID do pipeline"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
) -> None:
    """
    Exclui um pipeline.
    Usuários comuns só podem excluir pipelines de sua organização.
    """
    # Obter o pipeline existente
    if current_user.is_superuser:
        stmt = select(Pipeline).where(Pipeline.id == pipeline_id)
    else:
        stmt = select(Pipeline).where(
            Pipeline.id == pipeline_id,
            Pipeline.organization_id == current_user.organization_id
        )
    
    result = await db.execute(stmt)
    pipeline = result.scalar_one_or_none()
    
    if not pipeline:
        raise ResourceNotFoundError(resource="pipeline", resource_id=str(pipeline_id))
    
    # Realizar exclusão lógica (soft delete)
    pipeline.is_deleted = True
    
    db.add(pipeline)
    await db.commit()


@router.post("/{pipeline_id}/validate", response_model=Dict[str, Any])
async def validate_pipeline(
    pipeline_id: UUID = Path(..., description="ID do pipeline"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
) -> Dict[str, Any]:
    """
    Valida um pipeline enviando-o para o AI Service.
    Retorna o resultado da validação.
    """
    # Obter o pipeline existente
    if current_user.is_superuser:
        stmt = select(Pipeline).where(Pipeline.id == pipeline_id)
    else:
        stmt = select(Pipeline).where(
            Pipeline.id == pipeline_id,
            Pipeline.organization_id == current_user.organization_id
        )
    
    result = await db.execute(stmt)
    pipeline = result.scalar_one_or_none()
    
    if not pipeline:
        raise ResourceNotFoundError(resource="pipeline", resource_id=str(pipeline_id))
    
    # Preparar dados para enviar ao AI Service
    pipeline_data = {
        "id": str(pipeline.id),
        "name": pipeline.name,
        "nodes": pipeline.nodes,
        "connections": pipeline.connections,
        "config": pipeline.config
    }
    
    # Chamar o AI Service para validar o pipeline
    try:
        timeout = httpx.Timeout(settings.AI_SERVICE_TIMEOUT)
        async with httpx.AsyncClient(timeout=timeout) as client:
            response = await client.post(
                f"{settings.AI_SERVICE_URL}/api/pipelines/validate", 
                json=pipeline_data
            )
            
            if response.status_code != 200:
                logger.error(
                    f"Erro ao validar pipeline no AI Service: {response.text}",
                    extra={
                        "pipeline_id": str(pipeline_id),
                        "status_code": response.status_code,
                        "response": response.text
                    }
                )
                raise ExternalServiceError(
                    message=f"Erro na validação: {response.text}",
                    service_name="ai-service"
                )
                
            return response.json()
    except httpx.TimeoutException:
        logger.error(
            f"Timeout ao validar pipeline no AI Service",
            extra={
                "pipeline_id": str(pipeline_id),
                "timeout": settings.AI_SERVICE_TIMEOUT
            }
        )
        raise ExternalServiceError(
            message="Timeout ao validar pipeline",
            service_name="ai-service",
            is_unavailable=True
        )
    except httpx.RequestError as e:
        logger.error(
            f"Erro de conexão com AI Service: {str(e)}",
            extra={
                "pipeline_id": str(pipeline_id),
                "error": str(e)
            }
        )
        raise ExternalServiceError(
            message=f"Erro de conexão: {str(e)}",
            service_name="ai-service",
            is_unavailable=True
        )


@router.post("/{pipeline_id}/deploy", response_model=Dict[str, Any])
async def deploy_pipeline(
    pipeline_id: UUID = Path(..., description="ID do pipeline"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
) -> Dict[str, Any]:
    """
    Implanta um pipeline no dispositivo associado.
    Envia o pipeline para o AI Service para implantação.
    """
    # Obter o pipeline existente
    if current_user.is_superuser:
        stmt = select(Pipeline).where(Pipeline.id == pipeline_id)
    else:
        stmt = select(Pipeline).where(
            Pipeline.id == pipeline_id,
            Pipeline.organization_id == current_user.organization_id
        )
    
    result = await db.execute(stmt)
    pipeline = result.scalar_one_or_none()
    
    if not pipeline:
        raise ResourceNotFoundError(resource="pipeline", resource_id=str(pipeline_id))
    
    # Verificar se o pipeline tem um dispositivo associado
    if not pipeline.device_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Pipeline não tem um dispositivo associado"
        )
    
    # Obter informações do dispositivo
    device_result = await db.execute(
        select(Device).where(Device.id == pipeline.device_id)
    )
    device = device_result.scalar_one_or_none()
    
    if not device:
        raise ResourceNotFoundError(resource="device", resource_id=str(pipeline.device_id))
    
    # Preparar dados para enviar ao AI Service
    deploy_data = {
        "pipeline_id": str(pipeline.id),
        "device_id": str(device.id),
        "pipeline_data": {
            "name": pipeline.name,
            "nodes": pipeline.nodes,
            "connections": pipeline.connections,
            "config": pipeline.config
        },
        "device_data": {
            "ip_address": device.ip_address,
            "model": device.model,
            "firmware_version": device.firmware_version
        }
    }
    
    # Chamar o AI Service para implantar o pipeline
    try:
        timeout = httpx.Timeout(settings.AI_SERVICE_TIMEOUT)
        async with httpx.AsyncClient(timeout=timeout) as client:
            response = await client.post(
                f"{settings.AI_SERVICE_URL}/api/pipelines/deploy", 
                json=deploy_data
            )
            
            if response.status_code != 200:
                logger.error(
                    f"Erro ao implantar pipeline no AI Service: {response.text}",
                    extra={
                        "pipeline_id": str(pipeline_id),
                        "device_id": str(device.id),
                        "status_code": response.status_code,
                        "response": response.text
                    }
                )
                raise ExternalServiceError(
                    message=f"Erro na implantação: {response.text}",
                    service_name="ai-service"
                )
            
            # Atualizar o status do pipeline para 'deployed' se implantação bem-sucedida
            pipeline.status = "deployed"
            db.add(pipeline)
            await db.commit()
            
            return response.json()
    except httpx.TimeoutException:
        logger.error(
            f"Timeout ao implantar pipeline no AI Service",
            extra={
                "pipeline_id": str(pipeline_id),
                "device_id": str(device.id),
                "timeout": settings.AI_SERVICE_TIMEOUT
            }
        )
        raise ExternalServiceError(
            message="Timeout ao implantar pipeline",
            service_name="ai-service",
            is_unavailable=True
        )
    except httpx.RequestError as e:
        logger.error(
            f"Erro de conexão com AI Service: {str(e)}",
            extra={
                "pipeline_id": str(pipeline_id),
                "device_id": str(device.id),
                "error": str(e)
            }
        )
        raise ExternalServiceError(
            message=f"Erro de conexão: {str(e)}",
            service_name="ai-service",
            is_unavailable=True
        )
