# api/endpoints/events.py
from typing import Any, Dict, List, Optional
from fastapi import APIRouter, Depends, Path, Query, status, BackgroundTasks
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from uuid import UUID
from datetime import datetime, timedelta
import logging

from aios_common.db.models import Event, User, Device, Pipeline
from aios_common.schemas.event import Event as EventSchema
from aios_common.schemas.event import EventCreate, EventUpdate, EventWithDetails
from app.core.exceptions import ResourceNotFoundError
from app.api.deps import (
    get_db, get_current_active_user, get_organization,
    common_pagination_params, optional_organization_filter
)
from app.services.websocket import ConnectionManager


router = APIRouter()
logger = logging.getLogger(__name__)
ws_manager = ConnectionManager()


@router.get("/", response_model=List[EventSchema])
async def list_events(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
    pagination: Dict[str, int] = Depends(common_pagination_params),
    organization: Optional[Any] = Depends(optional_organization_filter),
    device_id: Optional[UUID] = None,
    pipeline_id: Optional[UUID] = None,
    event_type: Optional[str] = None,
    severity: Optional[str] = None,
    start_date: Optional[datetime] = None,
    end_date: Optional[datetime] = None
) -> List[Event]:
    """
    Lista todos os eventos.
    Usuários comuns só podem ver eventos de sua organização.
    Superusuários podem ver todos os eventos ou filtrar por organização.
    """
    page = pagination["page"]
    page_size = pagination["page_size"]
    skip = (page - 1) * page_size
    
    # Construir a consulta base
    stmt = select(Event)
    
    # Aplicar filtros de permissão
    if not current_user.is_superuser:
        # Usuários comuns só podem ver eventos da sua organização
        stmt = stmt.where(Event.organization_id == current_user.organization_id)
    elif organization:
        # Superusuários podem filtrar por organização específica
        stmt = stmt.where(Event.organization_id == organization.id)
    
    # Aplicar filtros adicionais
    if device_id:
        stmt = stmt.where(Event.device_id == device_id)
    
    if pipeline_id:
        stmt = stmt.where(Event.pipeline_id == pipeline_id)
    
    if event_type:
        stmt = stmt.where(Event.event_type == event_type)
    
    if severity:
        stmt = stmt.where(Event.severity == severity)
    
    # Filtrar por intervalo de datas
    if start_date:
        stmt = stmt.where(Event.timestamp >= start_date)
    
    if end_date:
        stmt = stmt.where(Event.timestamp <= end_date)
    
    # Ordenar por timestamp decrescente (eventos mais recentes primeiro)
    stmt = stmt.order_by(Event.timestamp.desc())
    
    # Aplicar paginação
    stmt = stmt.offset(skip).limit(page_size)
    result = await db.execute(stmt)
    events = result.scalars().all()
    
    return events


@router.post("/", response_model=EventSchema, status_code=status.HTTP_201_CREATED)
async def create_event(
    event_in: EventCreate,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
) -> Event:
    """
    Cria um novo evento.
    Associa automaticamente à organização do usuário atual se não for especificado.
    Realiza broadcast do evento via WebSocket para clientes conectados.
    """
    # Definir a organização (usar a do usuário se não especificada)
    org_id = event_in.organization_id or current_user.organization_id
    
    # Superusuários podem criar eventos para qualquer organização
    # Usuários comuns só podem criar para a sua própria organização
    if not current_user.is_superuser and org_id != current_user.organization_id:
        # Obter a organização (vai lançar ForbiddenError se não tiver acesso)
        await get_organization(org_id=org_id, db=db, current_user=current_user)
    
    # Verificar dispositivo se fornecido
    if event_in.device_id:
        device_result = await db.execute(
            select(Device).where(Device.id == event_in.device_id)
        )
        device = device_result.scalar_one_or_none()
        if not device:
            raise ResourceNotFoundError(resource="device", resource_id=str(event_in.device_id))
    
    # Verificar pipeline se fornecido
    if event_in.pipeline_id:
        pipeline_result = await db.execute(
            select(Pipeline).where(Pipeline.id == event_in.pipeline_id)
        )
        pipeline = pipeline_result.scalar_one_or_none()
        if not pipeline:
            raise ResourceNotFoundError(resource="pipeline", resource_id=str(event_in.pipeline_id))
    
    # Criar o evento
    event = Event(
        event_type=event_in.event_type,
        severity=event_in.severity,
        message=event_in.message,
        details=event_in.details,
        timestamp=event_in.timestamp or datetime.utcnow(),
        device_id=event_in.device_id,
        pipeline_id=event_in.pipeline_id,
        organization_id=org_id
    )
    
    db.add(event)
    await db.commit()
    await db.refresh(event)
    
    # Enviar o evento via WebSocket em segundo plano
    # para não bloquear a resposta da API
    background_tasks.add_task(
        ws_manager.broadcast_event,
        organization_id=str(org_id),
        event_data=event
    )
    
    return event


@router.get("/{event_id}", response_model=EventWithDetails)
async def get_event(
    event_id: UUID = Path(..., description="ID do evento"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
) -> Event:
    """
    Retorna detalhes de um evento específico.
    Usuários comuns só podem acessar eventos de sua organização.
    """
    # Construir a consulta com base nos privilégios do usuário
    if current_user.is_superuser:
        stmt = select(Event).where(Event.id == event_id)
    else:
        stmt = select(Event).where(
            Event.id == event_id,
            Event.organization_id == current_user.organization_id
        )
    
    result = await db.execute(stmt)
    event = result.scalar_one_or_none()
    
    if not event:
        raise ResourceNotFoundError(resource="event", resource_id=str(event_id))
        
    return event


@router.get("/device/{device_id}/latest", response_model=List[EventSchema])
async def get_latest_device_events(
    device_id: UUID = Path(..., description="ID do dispositivo"),
    limit: int = Query(10, ge=1, le=100, description="Número máximo de eventos a retornar"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
) -> List[Event]:
    """
    Retorna os eventos mais recentes para um dispositivo específico.
    """
    # Verificar se o dispositivo existe e se o usuário tem acesso
    if current_user.is_superuser:
        device_stmt = select(Device).where(Device.id == device_id)
    else:
        device_stmt = select(Device).where(
            Device.id == device_id,
            Device.organization_id == current_user.organization_id
        )
    
    device_result = await db.execute(device_stmt)
    device = device_result.scalar_one_or_none()
    
    if not device:
        raise ResourceNotFoundError(resource="device", resource_id=str(device_id))
    
    # Buscar os eventos mais recentes para este dispositivo
    stmt = (
        select(Event)
        .where(Event.device_id == device_id)
        .order_by(Event.timestamp.desc())
        .limit(limit)
    )
    
    result = await db.execute(stmt)
    events = result.scalars().all()
    
    return events


@router.get("/pipeline/{pipeline_id}/latest", response_model=List[EventSchema])
async def get_latest_pipeline_events(
    pipeline_id: UUID = Path(..., description="ID do pipeline"),
    limit: int = Query(10, ge=1, le=100, description="Número máximo de eventos a retornar"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
) -> List[Event]:
    """
    Retorna os eventos mais recentes para um pipeline específico.
    """
    # Verificar se o pipeline existe e se o usuário tem acesso
    if current_user.is_superuser:
        pipeline_stmt = select(Pipeline).where(Pipeline.id == pipeline_id)
    else:
        pipeline_stmt = select(Pipeline).where(
            Pipeline.id == pipeline_id,
            Pipeline.organization_id == current_user.organization_id
        )
    
    pipeline_result = await db.execute(pipeline_stmt)
    pipeline = pipeline_result.scalar_one_or_none()
    
    if not pipeline:
        raise ResourceNotFoundError(resource="pipeline", resource_id=str(pipeline_id))
    
    # Buscar os eventos mais recentes para este pipeline
    stmt = (
        select(Event)
        .where(Event.pipeline_id == pipeline_id)
        .order_by(Event.timestamp.desc())
        .limit(limit)
    )
    
    result = await db.execute(stmt)
    events = result.scalars().all()
    
    return events


@router.get("/stats/count", response_model=Dict[str, Any])
async def get_event_stats(
    time_range: str = Query("day", description="Intervalo de tempo (hour, day, week, month)"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
    organization: Optional[Any] = Depends(optional_organization_filter)
) -> Dict[str, Any]:
    """
    Retorna estatísticas de eventos para o painel.
    """
    # Determinar o intervalo de data
    now = datetime.utcnow()
    if time_range == "hour":
        start_time = now - timedelta(hours=1)
    elif time_range == "day":
        start_time = now - timedelta(days=1)
    elif time_range == "week":
        start_time = now - timedelta(weeks=1)
    elif time_range == "month":
        start_time = now - timedelta(days=30)
    else:
        start_time = now - timedelta(days=1)  # padrão: último dia
    
    # Filtrar por organização
    org_id = None
    if organization:
        org_id = organization.id
    elif not current_user.is_superuser:
        org_id = current_user.organization_id
    
    # Base query
    base_query = select(Event).where(Event.timestamp >= start_time)
    
    if org_id:
        base_query = base_query.where(Event.organization_id == org_id)
    
    # Contar por severidade
    severity_counts = {}
    for severity in ["info", "warning", "error", "critical"]:
        result = await db.execute(
            base_query.where(Event.severity == severity)
        )
        count = len(result.scalars().all())
        severity_counts[severity] = count
    
    # Contar por tipo
    type_query = base_query
    result = await db.execute(type_query)
    events = result.scalars().all()
    
    type_counts = {}
    for event in events:
        if event.event_type not in type_counts:
            type_counts[event.event_type] = 0
        type_counts[event.event_type] += 1
    
    # Total de eventos
    total_events = sum(severity_counts.values())
    
    return {
        "total": total_events,
        "by_severity": severity_counts,
        "by_type": type_counts,
        "time_range": time_range,
        "start_time": start_time,
        "end_time": now
    }
