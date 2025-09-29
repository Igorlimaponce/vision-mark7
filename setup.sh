#!/bin/bash

# Cores para formatação de saída
GREEN='\033[0;32m'
YELLOW='\033[0;33m'
BLUE='\033[0;34m'
RED='\033[0;31m'
NC='\033[0m' # No Color

echo -e "${BLUE}=======================================${NC}"
echo -e "${BLUE}  Configurando AIOS v2.0 Development  ${NC}"
echo -e "${BLUE}=======================================${NC}"

# Verificar se o Docker está rodando
if ! docker info > /dev/null 2>&1; then
  echo -e "${RED}[ERRO] Docker não está rodando. Por favor, inicie o Docker e tente novamente.${NC}"
  exit 1
fi

# Verificar se os arquivos docker-compose existem
if [ ! -f ./docker-compose.dev.yml ]; then
  echo -e "${RED}[ERRO] Arquivo docker-compose.dev.yml não encontrado.${NC}"
  exit 1
fi

# Criar diretório de ferramentas se não existir
if [ ! -d ./tools ]; then
  echo -e "${YELLOW}[INFO] Criando diretório de ferramentas...${NC}"
  mkdir -p ./tools
fi

# Verificar permissões dos scripts
echo -e "${YELLOW}[INFO] Configurando permissões dos scripts...${NC}"
chmod +x ./start.sh
chmod +x ./stop.sh
if [ -f ./tools/create_seed_data.py ]; then
  chmod +x ./tools/create_seed_data.py
fi

# Criar arquivo .env no backend se não existir
if [ ! -f ./backend/.env ]; then
  echo -e "${YELLOW}[INFO] Criando arquivo .env para o backend...${NC}"
  cat > ./backend/.env << 'ENVFILE'
# Database
POSTGRES_SERVER=db
POSTGRES_USER=postgres
POSTGRES_PASSWORD=postgres
POSTGRES_DB=aios
POSTGRES_PORT=5432
DB_ECHO_LOG=True
TIMESCALEDB_ENABLED=True

# Security
SECRET_KEY=development_secret_key_change_in_production
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=10080

# Environment
ENVIRONMENT=development
DEBUG=True

# CORS
CORS_ORIGINS=["http://localhost:3000", "http://localhost:8080", "http://localhost:5173"]
ALLOWED_HOSTS=["localhost", "127.0.0.1"]

# Redis
REDIS_HOST=redis
REDIS_PORT=6379
REDIS_DB=0

# AI Service
AI_SERVICE_URL=http://ai-service:8001
AI_SERVICE_TIMEOUT=30

# Logging
LOG_LEVEL=INFO
JSON_LOGS=True
LOG_TO_FILE=False
LOG_FILE_PATH=/tmp/aios/api.log

# Rate Limiting
RATE_LIMIT_MAX_REQUESTS=100
RATE_LIMIT_WINDOW_SECONDS=60
ENVFILE
fi

# Criar arquivo .env no ai-service se não existir
if [ ! -f ./ai-service/.env ]; then
  echo -e "${YELLOW}[INFO] Criando arquivo .env para o serviço de IA...${NC}"
  cat > ./ai-service/.env << 'ENVFILE'
# Database
POSTGRES_SERVER=db
POSTGRES_USER=postgres
POSTGRES_PASSWORD=postgres
POSTGRES_DB=aios
POSTGRES_PORT=5432

# Redis (Celery broker)
REDIS_HOST=redis
REDIS_PORT=6379
REDIS_DB=0

# Environment
ENVIRONMENT=development
DEBUG=True

# Logging
LOG_LEVEL=INFO
JSON_LOGS=True

# Models
MODELS_DIR=/app/models
ENVFILE
fi

# Verificar se as migrações Alembic estão configuradas corretamente
if [ ! -f ./backend/alembic/env.py ]; then
  echo -e "${YELLOW}[AVISO] Configuração Alembic não encontrada. As migrações precisam ser configuradas manualmente.${NC}"
else
  echo -e "${GREEN}[OK] Configuração Alembic encontrada.${NC}"
fi

echo -e "${GREEN}=======================================${NC}"
echo -e "${GREEN}  Configuração concluída com sucesso!  ${NC}"
echo -e "${GREEN}=======================================${NC}"
echo -e "${BLUE}  Para iniciar:  ${NC}./start.sh"
echo -e "${BLUE}  Para parar:    ${NC}./stop.sh"
echo -e "${GREEN}=======================================${NC}"

# Perguntar se deseja iniciar agora
read -p "Deseja iniciar o ambiente de desenvolvimento agora? [s/N] " -n 1 -r
echo    # mover para nova linha
if [[ $REPLY =~ ^[Ss]$ ]]; then
  echo -e "${YELLOW}[INFO] Iniciando ambiente de desenvolvimento...${NC}"
  ./start.sh
fi