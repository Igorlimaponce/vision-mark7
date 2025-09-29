FROM python:3.10-slim

WORKDIR /app

# Configurações de ambiente
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PYTHONPATH=/app

# Instalação de dependências do sistema
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    libpq-dev \
    && apt-get clean \
    && rm -rf /var/lib/apt/lists/*

# Cópia dos arquivos de requisitos e instalação de dependências
COPY requirements.txt .
RUN pip install --no-cache-dir --upgrade pip && \
    pip install --no-cache-dir -r requirements.txt

# Cópia do código fonte
COPY . .

# Porta exposta
EXPOSE 8000

# Comando padrão para execução
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
