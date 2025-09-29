#!/bin/bash

# Cores para formatação de saída
GREEN='\033[0;32m'
YELLOW='\033[0;33m'
BLUE='\033[0;34m'
RED='\033[0;31m'
NC='\033[0m' # No Color

echo -e "${BLUE}=======================================${NC}"
echo -e "${BLUE}  Seed de dados - AIOS v2.0           ${NC}"
echo -e "${BLUE}=======================================${NC}"

# Verificar se o Docker está rodando e os serviços estão ativos
if ! docker info > /dev/null 2>&1; then
  echo -e "${RED}[ERRO] Docker não está rodando. Por favor, inicie o Docker e tente novamente.${NC}"
  exit 1
fi

# Verificar se os serviços estão rodando
if ! docker-compose -f docker-compose.dev.yml ps | grep -q "Up"; then
  echo -e "${YELLOW}[AVISO] Os serviços não estão rodando. Deseja iniciar os serviços antes de criar os dados? [s/N] ${NC}"
  read -n 1 -r
  echo
  if [[ $REPLY =~ ^[Ss]$ ]]; then
    echo -e "${YELLOW}[INFO] Iniciando serviços...${NC}"
    ./start.sh
  else
    echo -e "${RED}[ERRO] Os serviços precisam estar rodando para criar dados de exemplo.${NC}"
    exit 1
  fi
fi

# Verificar se o script de seed existe
if [ ! -f ./tools/create_seed_data.py ]; then
  echo -e "${RED}[ERRO] Script de seed não encontrado. Verifique se o arquivo ./tools/create_seed_data.py existe.${NC}"
  exit 1
fi

echo -e "${YELLOW}[INFO] Criando dados de exemplo...${NC}"
echo -e "${YELLOW}[AVISO] Isso irá criar usuários, organizações, dispositivos, pipelines e eventos de exemplo no banco de dados.${NC}"
echo -e "${YELLOW}[AVISO] Os dados existentes não serão afetados, mas poderá haver conflitos de chaves.${NC}"

read -p "Deseja continuar? [s/N] " -n 1 -r
echo
if [[ ! $REPLY =~ ^[Ss]$ ]]; then
  echo -e "${YELLOW}[INFO] Operação cancelada pelo usuário.${NC}"
  exit 0
fi

# Executar script de seed dentro do container do backend
echo -e "${YELLOW}[INFO] Executando script de seed...${NC}"
docker-compose -f docker-compose.dev.yml exec backend python /app/tools/create_seed_data.py

if [ $? -ne 0 ]; then
  echo -e "${RED}[ERRO] Falha ao criar dados de exemplo. Verifique os logs para mais detalhes.${NC}"
  exit 1
fi

echo -e "${GREEN}=======================================${NC}"
echo -e "${GREEN}  Dados de exemplo criados com sucesso!${NC}"
echo -e "${GREEN}=======================================${NC}"
echo -e "${YELLOW}[INFO] Dados de exemplo foram criados no banco de dados.${NC}"
echo -e "${YELLOW}[INFO] Use as seguintes credenciais para acessar o sistema:${NC}"
echo -e "${BLUE}  Email: admin@org1.com${NC}"
echo -e "${BLUE}  Senha: password${NC}"
echo -e "${GREEN}=======================================${NC}"