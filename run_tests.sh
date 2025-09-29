#!/bin/bash

# Cores para formatação de saída
GREEN='\033[0;32m'
YELLOW='\033[0;33m'
BLUE='\033[0;34m'
RED='\033[0;31m'
NC='\033[0m' # No Color

echo -e "${BLUE}=======================================${NC}"
echo -e "${BLUE}  Executando testes - AIOS v2.0       ${NC}"
echo -e "${BLUE}=======================================${NC}"

# Verificar se o Docker está rodando e os serviços estão ativos
if ! docker info > /dev/null 2>&1; then
  echo -e "${RED}[ERRO] Docker não está rodando. Por favor, inicie o Docker e tente novamente.${NC}"
  exit 1
fi

if ! docker-compose -f docker-compose.dev.yml ps | grep -q "Up"; then
  echo -e "${YELLOW}[AVISO] Os serviços não estão rodando. Deseja iniciar os serviços antes de executar os testes? [s/N] ${NC}"
  read -n 1 -r
  echo
  if [[ $REPLY =~ ^[Ss]$ ]]; then
    echo -e "${YELLOW}[INFO] Iniciando serviços...${NC}"
    ./start.sh
  else
    echo -e "${YELLOW}[AVISO] Executando testes sem os serviços ativos. Alguns testes podem falhar.${NC}"
  fi
fi

# Perguntar quais testes executar
echo -e "${BLUE}Selecione os testes a serem executados:${NC}"
echo -e "1) Todos os testes"
echo -e "2) Testes do backend"
echo -e "3) Testes do serviço de IA"
echo -e "4) Testes específicos (por caminho)"
echo -e "q) Cancelar"
read -n 1 -r
echo

case $REPLY in
  1)
    echo -e "${YELLOW}[INFO] Executando todos os testes...${NC}"
    
    echo -e "\n${BLUE}Executando testes do backend...${NC}"
    docker-compose -f docker-compose.dev.yml exec backend pytest -v
    
    echo -e "\n${BLUE}Executando testes do serviço de IA...${NC}"
    docker-compose -f docker-compose.dev.yml exec ai-service pytest -v
    ;;
    
  2)
    echo -e "${YELLOW}[INFO] Executando testes do backend...${NC}"
    docker-compose -f docker-compose.dev.yml exec backend pytest -v
    ;;
    
  3)
    echo -e "${YELLOW}[INFO] Executando testes do serviço de IA...${NC}"
    docker-compose -f docker-compose.dev.yml exec ai-service pytest -v
    ;;
    
  4)
    echo -e "${YELLOW}Informe o caminho dos testes (ex: app/api/endpoints/test_events.py)${NC}"
    read test_path
    
    if [[ -z "$test_path" ]]; then
      echo -e "${RED}[ERRO] Caminho não informado.${NC}"
      exit 1
    fi
    
    echo -e "${YELLOW}Em qual serviço? (backend/ai-service)${NC}"
    read service_name
    
    if [[ "$service_name" == "backend" ]]; then
      echo -e "${YELLOW}[INFO] Executando testes específicos no backend...${NC}"
      docker-compose -f docker-compose.dev.yml exec backend pytest -v $test_path
    elif [[ "$service_name" == "ai-service" ]]; then
      echo -e "${YELLOW}[INFO] Executando testes específicos no serviço de IA...${NC}"
      docker-compose -f docker-compose.dev.yml exec ai-service pytest -v $test_path
    else
      echo -e "${RED}[ERRO] Serviço inválido. Use 'backend' ou 'ai-service'.${NC}"
      exit 1
    fi
    ;;
    
  q|Q)
    echo -e "${YELLOW}[INFO] Execução de testes cancelada.${NC}"
    exit 0
    ;;
    
  *)
    echo -e "${RED}[ERRO] Opção inválida.${NC}"
    exit 1
    ;;
esac

echo -e "${GREEN}=======================================${NC}"
echo -e "${GREEN}  Execução de testes concluída!       ${NC}"
echo -e "${GREEN}=======================================${NC}"