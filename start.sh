#!/bin/bash

# Cores para formatação de saída
GREEN='\033[0;32m'
YELLOW='\033[0;33m'
BLUE='\033[0;34m'
RED='\033[0;31m'
NC='\033[0m' # No Color

echo -e "${BLUE}=======================================${NC}"
echo -e "${BLUE}  Iniciando AIOS v2.0 - Development   ${NC}"
echo -e "${BLUE}=======================================${NC}"

# Verificar se o Docker está rodando
if ! docker info > /dev/null 2>&1; then
  echo -e "${RED}[ERRO] Docker não está rodando. Por favor, inicie o Docker e tente novamente.${NC}"
  exit 1
fi

echo -e "${YELLOW}[INFO] Verificando ambiente...${NC}"

# Verificar se os arquivos .env existem, senão criar a partir dos exemplos
if [ ! -f ./backend/.env ]; then
  if [ -f ./backend/.env.example ]; then
    echo -e "${YELLOW}[INFO] Criando arquivo .env para o backend a partir do exemplo...${NC}"
    cp ./backend/.env.example ./backend/.env
  else
    echo -e "${YELLOW}[INFO] Criando arquivo .env padrão para o backend...${NC}"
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
fi

echo -e "${YELLOW}[INFO] Iniciando serviços com Docker Compose...${NC}"
docker-compose -f docker-compose.dev.yml up -d

# Verificar se todos os serviços subiram corretamente
if [ $? -ne 0 ]; then
  echo -e "${RED}[ERRO] Falha ao iniciar os serviços. Verifique os logs para mais detalhes.${NC}"
  exit 1
fi

echo -e "${YELLOW}[INFO] Aguardando serviços inicializarem...${NC}"
sleep 5

# Executar migrações
echo -e "${YELLOW}[INFO] Executando migrações do banco de dados...${NC}"
docker-compose -f docker-compose.dev.yml exec backend alembic upgrade head

if [ $? -ne 0 ]; then
  echo -e "${RED}[AVISO] Falha nas migrações. O banco de dados pode não estar pronto ainda.${NC}"
  echo -e "${YELLOW}[INFO] Tentando novamente em 5 segundos...${NC}"
  sleep 5
  docker-compose -f docker-compose.dev.yml exec backend alembic upgrade head
fi

echo -e "${GREEN}=======================================${NC}"
echo -e "${GREEN}  AIOS v2.0 iniciado com sucesso!     ${NC}"
echo -e "${GREEN}=======================================${NC}"
echo -e "${BLUE}  API:       ${NC}http://localhost:8000/docs"
echo -e "${BLUE}  Frontend:  ${NC}http://localhost:5173"
echo -e "${GREEN}=======================================${NC}"

echo -e "${YELLOW}[INFO] Use './stop.sh' para parar todos os serviços.${NC}"
