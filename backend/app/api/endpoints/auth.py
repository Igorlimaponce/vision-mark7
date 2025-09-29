# api/endpoints/auth.py
from datetime import timedelta
from typing import Any, Dict

from fastapi import APIRouter, Depends, Body
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select

from aios_common.db.models import User, Organization
from app.core.config import settings
from app.core.security import create_access_token, get_password_hash, verify_password
from app.core.exceptions import UnauthorizedError, ResourceNotFoundError
from app.api.deps import get_db, get_current_active_user
from app.schemas.token import Token
from app.schemas.user import LoginRequest, User as UserSchema, PasswordReset


router = APIRouter()


@router.post("/login", response_model=Token)
async def login_access_token(
    form_data: OAuth2PasswordRequestForm = Depends(),
    db: AsyncSession = Depends(get_db)
) -> Dict[str, str]:
    """
    Endpoint para obter um token JWT de acesso através de OAuth2 com email e senha.
    
    Args:
        form_data: Formulário com username (email) e password
        db: Sessão do banco de dados
        
    Returns:
        Dict com access_token e token_type
        
    Raises:
        UnauthorizedError: Se as credenciais forem inválidas
    """
    # Busca o usuário pelo email
    result = await db.execute(
        select(User).where(User.email == form_data.username)
    )
    user = result.scalar_one_or_none()
    
    # Verifica se o usuário existe e a senha está correta
    if not user or not verify_password(form_data.password, user.password_hash):
        raise UnauthorizedError("Email ou senha incorretos")
    
    # Verifica se o usuário está ativo
    if not user.is_active:
        raise UnauthorizedError("Usuário inativo")
        
    # Busca a organização do usuário para incluir no token
    org_data = None
    if user.organization_id:
        org_result = await db.execute(
            select(Organization).where(Organization.id == user.organization_id)
        )
        org = org_result.scalar_one_or_none()
        if org:
            org_data = {
                "org_id": str(org.id),
                "org_name": org.name
            }
    
    # Define os escopos com base no tipo de usuário
    scopes = ["user"]
    if user.is_superuser:
        scopes.append("admin")
    
    # Cria o token JWT
    access_token_expires = timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    
    # Claims adicionais para o token
    extra_claims = {
        "email": user.email,
        "name": user.full_name
    }
    
    # Adiciona dados da organização se disponível
    if org_data:
        extra_claims.update(org_data)
    
    # Gera o token
    token = create_access_token(
        subject=str(user.id),
        expires_delta=access_token_expires,
        scopes=scopes,
        extra_claims=extra_claims
    )
    
    return {
        "access_token": token,
        "token_type": "bearer"
    }


@router.post("/login/json", response_model=Token)
async def login_json(
    login_data: LoginRequest,
    db: AsyncSession = Depends(get_db)
) -> Dict[str, str]:
    """
    Endpoint alternativo para login via JSON em vez de form-data.
    
    Args:
        login_data: Dados de login no formato JSON
        db: Sessão do banco de dados
        
    Returns:
        Dict com access_token e token_type
    """
    # Simula o formato OAuth2 para reutilizar a lógica do endpoint anterior
    form_data = OAuth2PasswordRequestForm(
        username=login_data.email,
        password=login_data.password,
        scope="",
        client_id=None,
        client_secret=None
    )
    
    return await login_access_token(form_data=form_data, db=db)


@router.post("/reset-password", response_model=UserSchema)
async def reset_password(
    password_data: PasswordReset,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
) -> Any:
    """
    Altera a senha do usuário atual.
    
    Args:
        password_data: Dados com senha antiga e nova senha
        current_user: Usuário autenticado atual
        db: Sessão do banco de dados
        
    Returns:
        Dados do usuário atualizados
        
    Raises:
        UnauthorizedError: Se a senha atual fornecida estiver incorreta
    """
    # Verifica se a senha atual está correta
    if not verify_password(password_data.old_password, current_user.password_hash):
        raise UnauthorizedError("Senha atual incorreta")
    
    # Gera o hash da nova senha
    current_user.password_hash = get_password_hash(password_data.new_password)
    
    # Salva no banco de dados
    db.add(current_user)
    await db.commit()
    await db.refresh(current_user)
    
    return current_user


@router.get("/me", response_model=UserSchema)
async def read_users_me(
    current_user: User = Depends(get_current_active_user)
) -> Any:
    """
    Retorna informações do usuário atual.
    
    Args:
        current_user: Usuário autenticado atual
        
    Returns:
        Dados do usuário atual
    """
    return current_user
