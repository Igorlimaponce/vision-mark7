FROM python:3.11-slim

# Definir diretório de trabalho
WORKDIR /app

# Instalar dependências do sistema para OpenCV, processamento de vídeo e Poetry
RUN apt-get update && apt-get install -y \
    gcc \
    g++ \
    curl \
    libglib2.0-0 \
    libsm6 \
    libxext6 \
    libxrender-dev \
    libgomp1 \
    libgthread-2.0-0 \
    libfontconfig1 \
    libgtk-3-0 \
    libgl1-mesa-glx \
    ffmpeg \
    && rm -rf /var/lib/apt/lists/* \
    && pip install poetry

# Configurar Poetry
ENV POETRY_NO_INTERACTION=1 \
    POETRY_VENV_IN_PROJECT=1 \
    POETRY_CACHE_DIR=/tmp/poetry_cache

# Copiar arquivos de dependência
COPY pyproject.toml poetry.lock* ./

# Instalar biblioteca comum primeiro
COPY ../common /common
WORKDIR /common
RUN poetry install --no-dev

# Voltar ao diretório da aplicação e instalar dependências
WORKDIR /app
RUN poetry install --no-dev && rm -rf $POETRY_CACHE_DIR

# Copiar código da aplicação
COPY ./app ./app

# Criar diretórios necessários
RUN mkdir -p /app/uploads /app/models

# Comando para executar o worker Celery usando Poetry
CMD ["poetry", "run", "celery", "-A", "app.celery_app", "worker", "--loglevel=info", "--concurrency=2"]