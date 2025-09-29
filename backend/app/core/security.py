# core/security.py
from datetime import datetime, timedelta
from typing import Any, Dict, Optional, Union

from jose import JWTError, jwt
from passlib.context import CryptContext
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer

from app.core.config import settings
from app.core.exceptions import UnauthorizedError


# Para verificação e geração de hashes de senhas
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

# OAuth2 para autenticação via token
oauth2_scheme = OAuth2PasswordBearer(
    tokenUrl=f"{settings.API_PREFIX}/auth/login"
)


def create_access_token(
    subject: Union[str, Any], 
    expires_delta: Optional[timedelta] = None,
    scopes: Optional[list] = None,
    extra_claims: Optional[Dict[str, Any]] = None
) -> str:
    """
    Gera um token JWT de acesso para o usuário.
    
    Args:
        subject: Identificador do usuário (geralmente user_id)
        expires_delta: Tempo de expiração opcional (usa o padrão se não informado)
        scopes: Lista de escopos/permissões do usuário
        extra_claims: Claims adicionais para incluir no token
    
    Returns:
        Token JWT codificado
    """
    if expires_delta:
        expire = datetime.utcnow() + expires_delta
    else:
        expire = datetime.utcnow() + timedelta(
            minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES
        )
        
    # Payload base do token
    to_encode = {
        "sub": str(subject),
        "exp": expire,
        "iat": datetime.utcnow(),
        "type": "access_token"
    }
    
    # Adiciona scopes se fornecidos
    if scopes:
        to_encode.update({"scopes": scopes})
        
    # Adiciona claims extras se fornecidos
    if extra_claims:
        to_encode.update(extra_claims)
        
    # Codifica o token com a chave secreta
    encoded_jwt = jwt.encode(
        to_encode, 
        settings.SECRET_KEY, 
        algorithm="HS256"
    )
    
    return encoded_jwt


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """
    Verifica se uma senha em texto corresponde ao hash armazenado.
    
    Args:
        plain_password: Senha em texto plano
        hashed_password: Hash da senha armazenada
        
    Returns:
        True se a senha corresponder ao hash, False caso contrário
    """
    return pwd_context.verify(plain_password, hashed_password)


def get_password_hash(password: str) -> str:
    """
    Gera um hash seguro para uma senha.
    
    Args:
        password: Senha em texto plano
        
    Returns:
        Hash da senha
    """
    return pwd_context.hash(password)


def decode_token(token: str) -> Dict[str, Any]:
    """
    Decodifica um token JWT e retorna os dados (payload).
    
    Args:
        token: Token JWT a ser decodificado
        
    Returns:
        Payload do token como um dicionário
        
    Raises:
        UnauthorizedError: Se o token for inválido ou estiver expirado
    """
    try:
        payload = jwt.decode(
            token, 
            settings.SECRET_KEY, 
            algorithms=["HS256"]
        )
        return payload
    except JWTError:
        raise UnauthorizedError("Token inválido ou expirado")


async def get_current_user(token: str = Depends(oauth2_scheme)) -> Dict[str, Any]:
    """
    Extrai e valida o usuário atual a partir do token JWT.
    
    Args:
        token: Token JWT do usuário atual (via Depends do FastAPI)
        
    Returns:
        Dados do usuário a partir do token decodificado
        
    Raises:
        UnauthorizedError: Se o token for inválido ou o usuário não for encontrado
    """
    try:
        payload = decode_token(token)
        user_id = payload.get("sub")
        if user_id is None:
            raise UnauthorizedError("Token inválido")
        
        # Aqui você pode adicionar lógica para buscar o usuário no banco de dados
        # E verificar se ele ainda está ativo/válido
        
        return payload
    except JWTError:
        raise UnauthorizedError("Credenciais inválidas")
