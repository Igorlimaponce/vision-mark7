# schemas/token.py
from typing import List, Optional
from pydantic import BaseModel, Field


class Token(BaseModel):
    """
    Schema para retorno de um token de acesso.
    """
    access_token: str
    token_type: str = "bearer"


class TokenPayload(BaseModel):
    """
    Schema para o payload de um token JWT.
    """
    sub: Optional[str] = None
    scopes: Optional[List[str]] = None
    org_id: Optional[str] = None
    name: Optional[str] = None
    email: Optional[str] = None


class TokenData(BaseModel):
    """
    Schema para dados extraídos de um token.
    """
    user_id: str
    scopes: Optional[List[str]] = None
