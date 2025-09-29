# schemas/user.py
from typing import List, Optional
from datetime import datetime
from pydantic import BaseModel, EmailStr, Field, UUID4, validator


class UserBase(BaseModel):
    """
    Schema base para usuários.
    """
    email: Optional[EmailStr] = None
    full_name: Optional[str] = None
    is_active: Optional[bool] = True


class UserCreate(UserBase):
    """
    Schema para criação de usuário.
    """
    email: EmailStr
    password: str = Field(..., min_length=8)
    full_name: str
    organization_id: Optional[UUID4] = None


class UserUpdate(UserBase):
    """
    Schema para atualização de usuário.
    """
    password: Optional[str] = Field(None, min_length=8)


class UserInDBBase(UserBase):
    """
    Schema base para usuário no banco de dados.
    """
    id: UUID4
    email: EmailStr
    full_name: str
    is_active: bool
    is_superuser: bool
    created_at: datetime
    updated_at: datetime
    
    class Config:
        orm_mode = True


class User(UserInDBBase):
    """
    Schema para retornar usuário via API.
    """
    pass


class UserWithOrg(User):
    """
    Schema para retornar usuário com organização.
    """
    organization_id: Optional[UUID4] = None
    organization_name: Optional[str] = None


class UserInDB(UserInDBBase):
    """
    Schema para usuário armazenado no banco de dados.
    Inclui o hash da senha.
    """
    password_hash: str


class LoginRequest(BaseModel):
    """
    Schema para requisição de login.
    """
    email: EmailStr
    password: str


class PasswordReset(BaseModel):
    """
    Schema para reset de senha.
    """
    old_password: str
    new_password: str = Field(..., min_length=8)
    
    @validator("new_password")
    def passwords_must_be_different(cls, v, values):
        if "old_password" in values and v == values["old_password"]:
            raise ValueError("A nova senha deve ser diferente da senha atual")
        return v
