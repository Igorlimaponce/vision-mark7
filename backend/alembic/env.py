from logging.config import fileConfig
import os
import sys
from pathlib import Path

from sqlalchemy import engine_from_config
from sqlalchemy import pool
from alembic import context

# Adiciona o diretório pai ao caminho de importação
BASE_DIR = Path(__file__).resolve().parent.parent
sys.path.append(str(BASE_DIR))

# Importa os modelos e a configuração
from app.db.session import Base
from app.core.config import settings

# this is the Alembic Config object, which provides
# access to the values within the .ini file in use.
config = context.config

# Configure a URL do banco de dados a partir das configurações da aplicação
config.set_main_option("sqlalchemy.url", settings.SQLALCHEMY_DATABASE_URI)

# Interpret the config file for Python logging.
# This line sets up loggers basically.
if config.config_file_name is not None:
    fileConfig(config.config_file_name)

# Adiciona o modelo ao contexto do metadado para detecção automática
target_metadata = Base.metadata

# Outros valores de configuração, definidos pela necessidade do env.py,
# podem ser adquiridos:
# my_important_option = config.get_main_option("my_important_option")
# ... etc.


def run_migrations_offline() -> None:
    """
    Execute migrações em modo 'offline'.
    
    Este configura o contexto com apenas uma URL
    e não um Engine, embora um Engine seja aceitável
    aqui também. Ao ignorar o Engine e não ter uma conexão,
    as migrações serão executadas com o 'output' direcionado para arquivo.
    """
    url = config.get_main_option("sqlalchemy.url")
    context.configure(
        url=url,
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
    )

    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    """
    Execute migrações no modo 'online'.
    
    Neste cenário temos acesso ao Engine
    e podemos usar begin_transaction() com uma conexão desse Engine.
    """
    connectable = engine_from_config(
        config.get_section(config.config_ini_section, {}),
        prefix="sqlalchemy.",
        poolclass=pool.NullPool,
    )

    with connectable.connect() as connection:
        context.configure(
            connection=connection, 
            target_metadata=target_metadata,
            # Comparar tipos entre versões do banco para migrações
            compare_type=True,
            # Comparar server defaults para migrações
            compare_server_default=True,
        )

        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
