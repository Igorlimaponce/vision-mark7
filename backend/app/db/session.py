# db/session.py
import logging
from typing import AsyncGenerator, Optional
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession, AsyncEngine
from sqlalchemy.orm import sessionmaker, declarative_base

from app.core.config import settings

logger = logging.getLogger(__name__)

# Base para os modelos SQLAlchemy
Base = declarative_base()

# Criação do engine assíncrono
engine = create_async_engine(
    settings.SQLALCHEMY_DATABASE_URI,
    echo=settings.DB_ECHO_LOG,
    pool_pre_ping=True,
    pool_size=settings.DB_POOL_SIZE,
    max_overflow=settings.DB_MAX_OVERFLOW,
    pool_timeout=settings.DB_POOL_TIMEOUT,
    pool_recycle=settings.DB_POOL_RECYCLE
)

# Criação da sessão assíncrona
async_session_factory = sessionmaker(
    engine, class_=AsyncSession, expire_on_commit=False, autocommit=False, autoflush=False
)

# Sessão assíncrona para uso com contexto
async_session = async_session_factory


async def get_db_session() -> AsyncGenerator[AsyncSession, None]:
    """
    Gera uma sessão de banco de dados assíncrona.
    
    Yields:
        AsyncSession: Sessão de banco de dados assíncrona
    """
    async with async_session() as session:
        try:
            yield session
        except Exception as e:
            await session.rollback()
            logger.error(f"Erro na sessão do banco de dados: {str(e)}")
            raise
        finally:
            await session.close()


async def init_db() -> None:
    """
    Inicializa o banco de dados criando todas as tabelas definidas.
    """
    try:
        async with engine.begin() as conn:
            # Criar todas as tabelas se elas não existirem
            await conn.run_sync(Base.metadata.create_all)
        
        logger.info("Banco de dados inicializado com sucesso")
    except Exception as e:
        logger.error(f"Erro ao inicializar o banco de dados: {str(e)}")
        raise


async def close_db_connections() -> None:
    """
    Fecha todas as conexões com o banco de dados.
    """
    try:
        await engine.dispose()
        logger.info("Conexões com o banco de dados fechadas com sucesso")
    except Exception as e:
        logger.error(f"Erro ao fechar conexões com o banco de dados: {str(e)}")
