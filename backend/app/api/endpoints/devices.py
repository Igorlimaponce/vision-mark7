# api/endpoints/devices.py
from typing import Any, Dict, List, Optional
from fastapi import APIRouter, Depends, Path, Query, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from uuid import UUID

from aios_common.db.models import Device, User
from aios_common.schemas.device import Device as DeviceSchema
from aios_common.schemas.device import DeviceCreate, DeviceUpdate
from app.core.exceptions import ResourceNotFoundError
from app.api.deps import (
    get_db, get_current_active_user, get_organization,
    common_pagination_params, optional_organization_filter
)


router = APIRouter()


@router.get("/", response_model=List[DeviceSchema])
async def list_devices(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
    pagination: Dict[str, int] = Depends(common_pagination_params),
    organization: Optional[Any] = Depends(optional_organization_filter),
    status: Optional[str] = None,
    query: Optional[str] = None
) -> List[Device]:
    """
    Lista todos os dispositivos.
    Usuários comuns só podem ver dispositivos de sua organização.
    Superusuários podem ver todos os dispositivos ou filtrar por organização.
    """
    page = pagination["page"]
    page_size = pagination["page_size"]
    skip = (page - 1) * page_size
    
    # Construir a consulta base
    stmt = select(Device)
    
    # Aplicar filtros de permissão
    if not current_user.is_superuser:
        # Usuários comuns só podem ver dispositivos da sua organização
        stmt = stmt.where(Device.organization_id == current_user.organization_id)
    elif organization:
        # Superusuários podem filtrar por organização específica
        stmt = stmt.where(Device.organization_id == organization.id)
    
    # Filtrar por status
    if status:
        stmt = stmt.where(Device.status == status)
    
    # Filtrar por busca textual
    if query:
        search = f"%{query}%"
        stmt = stmt.where(
            (Device.name.ilike(search)) | 
            (Device.serial_number.ilike(search)) |
            (Device.location.ilike(search))
        )
    
    # Aplicar paginação
    stmt = stmt.offset(skip).limit(page_size)
    result = await db.execute(stmt)
    devices = result.scalars().all()
    
    return devices


@router.post("/", response_model=DeviceSchema, status_code=status.HTTP_201_CREATED)
async def create_device(
    device_in: DeviceCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
) -> Device:
    """
    Cria um novo dispositivo.
    Associa automaticamente à organização do usuário atual se não for especificado.
    """
    # Definir a organização (usar a do usuário se não especificada)
    org_id = device_in.organization_id or current_user.organization_id
    
    # Superusuários podem criar dispositivos para qualquer organização
    # Usuários comuns só podem criar para a sua própria organização
    if not current_user.is_superuser and org_id != current_user.organization_id:
        # Obter a organização (vai lançar ForbiddenError se não tiver acesso)
        await get_organization(org_id=org_id, db=db, current_user=current_user)
    
    # Criar o dispositivo
    device = Device(
        name=device_in.name,
        serial_number=device_in.serial_number,
        model=device_in.model,
        status=device_in.status or "offline",
        location=device_in.location,
        ip_address=device_in.ip_address,
        mac_address=device_in.mac_address,
        firmware_version=device_in.firmware_version,
        config=device_in.config,
        metadata=device_in.metadata,
        organization_id=org_id
    )
    
    db.add(device)
    await db.commit()
    await db.refresh(device)
    
    return device


@router.get("/{device_id}", response_model=DeviceSchema)
async def get_device(
    device_id: UUID = Path(..., description="ID do dispositivo"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
) -> Device:
    """
    Retorna detalhes de um dispositivo específico.
    Usuários comuns só podem acessar dispositivos de sua organização.
    """
    # Construir a consulta com base nos privilégios do usuário
    if current_user.is_superuser:
        stmt = select(Device).where(Device.id == device_id)
    else:
        stmt = select(Device).where(
            Device.id == device_id,
            Device.organization_id == current_user.organization_id
        )
    
    result = await db.execute(stmt)
    device = result.scalar_one_or_none()
    
    if not device:
        raise ResourceNotFoundError(resource="device", resource_id=str(device_id))
        
    return device


@router.put("/{device_id}", response_model=DeviceSchema)
async def update_device(
    device_update: DeviceUpdate,
    device_id: UUID = Path(..., description="ID do dispositivo"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
) -> Device:
    """
    Atualiza um dispositivo existente.
    Usuários comuns só podem atualizar dispositivos de sua organização.
    """
    # Obter o dispositivo existente
    if current_user.is_superuser:
        stmt = select(Device).where(Device.id == device_id)
    else:
        stmt = select(Device).where(
            Device.id == device_id,
            Device.organization_id == current_user.organization_id
        )
    
    result = await db.execute(stmt)
    device = result.scalar_one_or_none()
    
    if not device:
        raise ResourceNotFoundError(resource="device", resource_id=str(device_id))
    
    # Atualizar campos fornecidos
    update_data = device_update.dict(exclude_unset=True)
    
    # Se tentar mudar a organização, verificar permissões
    if "organization_id" in update_data and not current_user.is_superuser:
        if update_data["organization_id"] != current_user.organization_id:
            # Usuários comuns não podem mover dispositivos para outras organizações
            raise ResourceNotFoundError(resource="device", resource_id=str(device_id))
    
    # Atualizar os campos
    for field, value in update_data.items():
        setattr(device, field, value)
    
    db.add(device)
    await db.commit()
    await db.refresh(device)
    
    return device


@router.delete("/{device_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_device(
    device_id: UUID = Path(..., description="ID do dispositivo"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
) -> None:
    """
    Exclui um dispositivo.
    Usuários comuns só podem excluir dispositivos de sua organização.
    """
    # Obter o dispositivo existente
    if current_user.is_superuser:
        stmt = select(Device).where(Device.id == device_id)
    else:
        stmt = select(Device).where(
            Device.id == device_id,
            Device.organization_id == current_user.organization_id
        )
    
    result = await db.execute(stmt)
    device = result.scalar_one_or_none()
    
    if not device:
        raise ResourceNotFoundError(resource="device", resource_id=str(device_id))
    
    # Realizar exclusão lógica (soft delete)
    device.is_deleted = True
    
    db.add(device)
    await db.commit()
