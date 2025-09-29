#!/bin/bash

# Cores para formatação de saída
GREEN='\033[0;32m'
YELLOW='\033[0;33m'
BLUE='\033[0;34m'
RED='\033[0;31m'
NC='\033[0m' # No Color

echo -e "${BLUE}=======================================${NC}"
echo -e "${BLUE}  Parando AIOS v2.0 - Development     ${NC}"
echo -e "${BLUE}=======================================${NC}"

# Verificar se o Docker está rodando
if ! docker info > /dev/null 2>&1; then
  echo -e "${RED}[ERRO] Docker não está rodando. Por favor, inicie o Docker e tente novamente.${NC}"
  exit 1
fi

# Parar os serviços
echo -e "${YELLOW}[INFO] Parando todos os serviços...${NC}"
docker-compose -f docker-compose.dev.yml down

if [ $? -eq 0 ]; then
  echo -e "${GREEN}[SUCESSO] Todos os serviços foram parados com sucesso.${NC}"
else
  echo -e "${RED}[ERRO] Falha ao parar os serviços. Verifique os logs para mais detalhes.${NC}"
  exit 1
fi

# Opção para remover volumes (dados)
read -p "Remover volumes (dados)? Isso apagará todos os dados do banco. [s/N] " -n 1 -r
echo    # mover para nova linha
if [[ $REPLY =~ ^[Ss]$ ]]; then
  echo -e "${YELLOW}[INFO] Removendo volumes...${NC}"
  docker-compose -f docker-compose.dev.yml down -v
  
  if [ $? -eq 0 ]; then
    echo -e "${GREEN}[SUCESSO] Volumes removidos com sucesso.${NC}"
  else
    echo -e "${RED}[ERRO] Falha ao remover volumes.${NC}"
    exit 1
  fi
fi

echo -e "${GREEN}=======================================${NC}"
echo -e "${GREEN}  AIOS v2.0 parado com sucesso!       ${NC}"
echo -e "${GREEN}=======================================${NC}"
echo -e "${YELLOW}[INFO] Use './start.sh' para iniciar todos os serviços novamente.${NC}"
