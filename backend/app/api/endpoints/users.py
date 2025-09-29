# api/endpoints/users.py
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, Path, Query, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from uuid import UUID

from aios_common.db.models import User, Organization
from app.core.security import get_password_hash
from app.core.exceptions import ResourceNotFoundError, ConflictError
from app.api.deps import (
    get_db, get_current_active_user, get_current_superuser, 
    common_pagination_params, optional_organization_filter
)
from app.schemas.user import User as UserSchema, UserCreate, UserUpdate


router = APIRouter()


@router.get("/", response_model=List[UserSchema])
async def list_users(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
    pagination: Dict[str, int] = Depends(common_pagination_params),
    organization: Optional[Organization] = Depends(optional_organization_filter),
    is_active: Optional[bool] = None,
    query: Optional[str] = None
) -> List[User]:
    """
    Retorna a lista de usuários.
    Usuários comuns só podem ver usuários de suas organizações.
    Superusuários podem ver todos os usuários ou filtrar por organização.
    """
    page = pagination["page"]
    page_size = pagination["page_size"]
    skip = (page - 1) * page_size
    
    # Construir a consulta base
    stmt = select(User)
    
    # Aplicar filtros
    if not current_user.is_superuser:
        # Usuários comuns só podem ver usuários da sua organização
        stmt = stmt.where(User.organization_id == current_user.organization_id)
    elif organization:
        # Superusuários podem filtrar por organização específica
        stmt = stmt.where(User.organization_id == organization.id)
        
    # Filtrar por status de atividade
    if is_active is not None:
        stmt = stmt.where(User.is_active == is_active)
        
    # Filtrar por busca textual
    if query:
        search = f"%{query}%"
        stmt = stmt.where(
            (User.email.ilike(search)) | 
            (User.full_name.ilike(search))
        )
    
    # Aplicar paginação
    stmt = stmt.offset(skip).limit(page_size)
    result = await db.execute(stmt)
    users = result.scalars().all()
    
    return users


@router.post("/", response_model=UserSchema, status_code=status.HTTP_201_CREATED)
async def create_user(
    user_in: UserCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_superuser)  # Só superusuários podem criar outros usuários
) -> User:
    """
    Cria um novo usuário.
    Apenas superusuários podem criar outros usuários.
    """
    # Verificar se o email já está em uso
    result = await db.execute(select(User).where(User.email == user_in.email))
    existing_user = result.scalar_one_or_none()
    if existing_user:
        raise ConflictError(message="Email já está em uso", field="email")
        
    # Verificar se a organização existe (se fornecida)
    if user_in.organization_id:
        org_result = await db.execute(
            select(Organization).where(Organization.id == user_in.organization_id)
        )
        organization = org_result.scalar_one_or_none()
        if not organization:
            raise ResourceNotFoundError(
                resource="organization", 
                resource_id=str(user_in.organization_id)
            )
    
    # Criar o novo usuário
    password_hash = get_password_hash(user_in.password)
    
    user = User(
        email=user_in.email,
        full_name=user_in.full_name,
        password_hash=password_hash,
        is_active=user_in.is_active,
        is_superuser=False,  # Por padrão, novos usuários não são superusuários
        organization_id=user_in.organization_id
    )
    
    db.add(user)
    await db.commit()
    await db.refresh(user)
    
    return user


@router.get("/{user_id}", response_model=UserSchema)
async def get_user(
    user_id: UUID = Path(..., description="ID do usuário"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
) -> User:
    """
    Retorna detalhes de um usuário específico.
    Usuários comuns só podem acessar seus próprios dados ou de usuários da mesma organização.
    Superusuários podem acessar qualquer usuário.
    """
    # Verificar se o usuário tem permissão para acessar
    if str(current_user.id) != str(user_id) and not current_user.is_superuser:
        # Para usuários comuns, verificar se o usuário solicitado está na mesma organização
        stmt = select(User).where(
            User.id == user_id,
            User.organization_id == current_user.organization_id
        )
    else:
        # Para superusuários ou o próprio usuário
        stmt = select(User).where(User.id == user_id)
    
    result = await db.execute(stmt)
    user = result.scalar_one_or_none()
    
    if not user:
        raise ResourceNotFoundError(resource="user", resource_id=str(user_id))
        
    return user


@router.put("/{user_id}", response_model=UserSchema)
async def update_user(
    user_update: UserUpdate,
    user_id: UUID = Path(..., description="ID do usuário"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
) -> User:
    """
    Atualiza um usuário existente.
    Usuários comuns só podem atualizar seus próprios dados.
    Superusuários podem atualizar qualquer usuário.
    """
    # Verificar se o usuário existe
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    
    if not user:
        raise ResourceNotFoundError(resource="user", resource_id=str(user_id))
    
    # Verificar se o usuário tem permissão para atualizar
    if str(current_user.id) != str(user_id) and not current_user.is_superuser:
        raise ResourceNotFoundError(resource="user", resource_id=str(user_id))
    
    # Atualizar campos fornecidos
    update_data = user_update.dict(exclude_unset=True)
    
    # Se a senha foi fornecida, hashear antes de salvar
    if "password" in update_data:
        password = update_data.pop("password")
        user.password_hash = get_password_hash(password)
    
    # Atualizar os campos restantes
    for field, value in update_data.items():
        setattr(user, field, value)
    
    db.add(user)
    await db.commit()
    await db.refresh(user)
    
    return user


@router.delete("/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_user(
    user_id: UUID = Path(..., description="ID do usuário"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_superuser)  # Só superusuários podem excluir
) -> None:
    """
    Exclui (desativa) um usuário.
    Apenas superusuários podem excluir usuários.
    A exclusão é lógica (soft delete), definindo is_active como False.
    """
    # Verificar se o usuário existe
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    
    if not user:
        raise ResourceNotFoundError(resource="user", resource_id=str(user_id))
    
    # Realizar soft delete (marcar como inativo)
    user.is_active = False
    
    db.add(user)
    await db.commit()
