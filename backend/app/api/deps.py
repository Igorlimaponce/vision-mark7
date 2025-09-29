# api/deps.py
from typing import AsyncGenerator, Dict, Any, List, Optional

from fastapi import Depends, HTTPException, Query, Path, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from uuid import UUID

from aios_common.db.models import User, Organization
from app.core.security import get_current_user
from app.core.exceptions import ResourceNotFoundError, ForbiddenError
from app.db.session import async_session


async def get_db() -> AsyncGenerator[AsyncSession, None]:
    """
    Dependência para fornecer uma sessão de banco de dados assíncrona.
    
    Yields:
        AsyncSession: Sessão do SQLAlchemy
    """
    async with async_session() as session:
        try:
            yield session
        finally:
            await session.close()


async def get_current_active_user(
    token_data: Dict[str, Any] = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
) -> User:
    """
    Dependência para obter o usuário atual a partir do token JWT.
    Verifica se o usuário está ativo.
    
    Args:
        token_data: Dados do token JWT decodificado
        db: Sessão do banco de dados
        
    Returns:
        User: Objeto do usuário atual
        
    Raises:
        UnauthorizedError: Se o usuário não for encontrado ou estiver inativo
    """
    user_id = token_data.get("sub")
    
    # Busca o usuário no banco de dados
    result = await db.execute(
        select(User).where(User.id == user_id, User.is_active == True)
    )
    user = result.scalar_one_or_none()
    
    if not user:
        raise UnauthorizedError("Usuário inativo ou não encontrado")
        
    return user


async def get_current_superuser(
    current_user: User = Depends(get_current_active_user)
) -> User:
    """
    Dependência para verificar se o usuário atual é um superusuário.
    
    Args:
        current_user: Usuário atual
        
    Returns:
        User: O usuário atual se for superusuário
        
    Raises:
        ForbiddenError: Se o usuário não for um superusuário
    """
    if not current_user.is_superuser:
        raise ForbiddenError(message="Permissão de superusuário necessária")
        
    return current_user


async def get_organization(
    org_id: UUID = Path(..., description="ID da organização"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
) -> Organization:
    """
    Dependência para obter uma organização pelo ID e verificar se o usuário tem acesso.
    
    Args:
        org_id: ID da organização
        db: Sessão do banco de dados
        current_user: Usuário atual
        
    Returns:
        Organization: A organização solicitada
        
    Raises:
        ResourceNotFoundError: Se a organização não for encontrada
        ForbiddenError: Se o usuário não tiver acesso à organização
    """
    # Superusuários têm acesso a todas as organizações
    if current_user.is_superuser:
        result = await db.execute(
            select(Organization).where(Organization.id == org_id)
        )
    else:
        # Usuários regulares só podem acessar suas próprias organizações
        result = await db.execute(
            select(Organization)
            .join(Organization.users)
            .where(Organization.id == org_id, User.id == current_user.id)
        )
    
    organization = result.scalar_one_or_none()
    
    if not organization:
        raise ResourceNotFoundError(resource="organization", resource_id=str(org_id))
        
    return organization


# Dependências para paginação comum
async def common_pagination_params(
    page: int = Query(1, ge=1, description="Número da página"),
    page_size: int = Query(50, ge=1, le=100, description="Tamanho da página")
) -> Dict[str, int]:
    """
    Parâmetros comuns de paginação para endpoints.
    
    Args:
        page: Número da página (começando em 1)
        page_size: Número de itens por página
        
    Returns:
        Dict com parâmetros de paginação
    """
    return {"page": page, "page_size": page_size}


# Dependência para filtro por organização opcional
async def optional_organization_filter(
    org_id: Optional[UUID] = Query(None, description="Filtrar por organização (ID)"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
) -> Optional[Organization]:
    """
    Dependência para filtrar por organização opcionalmente.
    
    Args:
        org_id: ID opcional da organização para filtrar
        db: Sessão do banco de dados
        current_user: Usuário atual
        
    Returns:
        Organization ou None: A organização se fornecida e válida
        
    Raises:
        ResourceNotFoundError: Se a organização não for encontrada
        ForbiddenError: Se o usuário não tiver acesso à organização
    """
    if not org_id:
        return None
        
    return await get_organization(org_id, db, current_user)
