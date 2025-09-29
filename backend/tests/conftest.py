# tests/conftest.py
import asyncio
import os
import pytest
import warnings
from typing import AsyncGenerator, Dict, Generator

from fastapi import FastAPI
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import NullPool

from app.db.session import Base, get_db_session
from app.core.config import settings
from app.main import get_application
from app.core.security import create_access_token

# Criação de engine de teste com NullPool para evitar conexões persistentes
TEST_DATABASE_URL = "postgresql+asyncpg://postgres:postgres@localhost:5432/aios_test"
engine_test = create_async_engine(TEST_DATABASE_URL, poolclass=NullPool)
TestingSessionLocal = sessionmaker(engine_test, expire_on_commit=False, class_=AsyncSession)


@pytest.fixture(scope="session")
def event_loop():
    """
    Cria um loop de evento para testes.
    """
    loop = asyncio.get_event_loop_policy().new_event_loop()
    yield loop
    loop.close()


@pytest.fixture(scope="function")
async def db() -> AsyncGenerator[AsyncSession, None]:
    """
    Cria uma sessão de banco de dados para testes.
    """
    async with engine_test.begin() as conn:
        # Criar todas as tabelas para o teste
        await conn.run_sync(Base.metadata.create_all)
        
    async with TestingSessionLocal() as session:
        yield session
        
    # Limpar tabelas após o teste
    async with engine_test.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)


@pytest.fixture(scope="function")
async def client(db) -> AsyncGenerator[AsyncClient, None]:
    """
    Cria um cliente de teste para a aplicação.
    """
    app = get_application()
    
    # Sobrescrever a dependência de DB para usar a sessão de teste
    async def override_get_db():
        yield db
    
    app.dependency_overrides[get_db_session] = override_get_db
    
    async with AsyncClient(app=app, base_url="http://test") as client:
        yield client


@pytest.fixture(scope="function")
def superuser_token() -> Dict[str, str]:
    """
    Retorna um token JWT válido para um superusuário.
    """
    return {
        "Authorization": f"Bearer {create_access_token(
            data={'sub': '00000000-0000-0000-0000-000000000001', 
                  'org_id': '00000000-0000-0000-0000-000000000001',
                  'role': 'admin',
                  'scopes': ['admin']}
        )}"
    }


@pytest.fixture(scope="function")
def regular_user_token() -> Dict[str, str]:
    """
    Retorna um token JWT válido para um usuário regular.
    """
    return {
        "Authorization": f"Bearer {create_access_token(
            data={'sub': '00000000-0000-0000-0000-000000000002', 
                  'org_id': '00000000-0000-0000-0000-000000000002',
                  'role': 'viewer',
                  'scopes': ['read']}
        )}"
    }
