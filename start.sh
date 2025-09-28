#!/bin/bash

# AIOS v2 - Script de inicialização rápida

set -e

echo "🚀 Iniciando AIOS v2..."

# Verificar se Docker e Docker Compose estão instalados
if ! command -v docker &> /dev/null; then
    echo "❌ Docker não encontrado. Por favor, instale o Docker primeiro."
    exit 1
fi

if ! command -v docker-compose &> /dev/null && ! docker compose version &> /dev/null; then
    echo "❌ Docker Compose não encontrado. Por favor, instale o Docker Compose primeiro."
    exit 1
fi

# Verificar se arquivo .env existe
if [ ! -f .env ]; then
    echo "⚠️  Arquivo .env não encontrado. Criando arquivo de exemplo..."
    cp .env.example .env 2>/dev/null || echo "Por favor, configure o arquivo .env manualmente."
fi

# Criar diretórios necessários
echo "📁 Criando diretórios..."
mkdir -p backend-api/uploads
mkdir -p ai-service/app/models/yolov8

# Parar serviços se estiverem rodando
echo "🛑 Parando serviços existentes..."
docker-compose down --remove-orphans 2>/dev/null || true

# Limpar volumes antigos se solicitado
if [ "$1" == "clean" ]; then
    echo "🧹 Limpando volumes..."
    docker-compose down -v
    docker system prune -f
fi

# Build e iniciar serviços
echo "🔨 Fazendo build dos serviços..."
docker-compose build --no-cache

echo "▶️  Iniciando serviços..."
docker-compose up -d

# Aguardar serviços iniciarem
echo "⏳ Aguardando serviços iniciarem..."
sleep 10

# Verificar status
echo "🔍 Verificando status dos serviços..."
docker-compose ps

# Verificar se os serviços estão saudáveis
echo "🏥 Verificando saúde dos serviços..."

# Backend API
if curl -f http://localhost:8000/health &>/dev/null; then
    echo "✅ Backend API está rodando"
else
    echo "❌ Backend API não está respondendo"
fi

# Frontend
if curl -f http://localhost:3000 &>/dev/null; then
    echo "✅ Frontend está rodando"
else
    echo "⚠️  Frontend pode ainda estar iniciando"
fi

# Redis
if docker-compose exec redis redis-cli ping &>/dev/null; then
    echo "✅ Redis está rodando"
else
    echo "❌ Redis não está respondendo"
fi

echo ""
echo "🎉 AIOS v2 iniciado!"
echo ""
echo "📋 Acesso aos serviços:"
echo "   Frontend:     http://localhost:3000"
echo "   Backend API:  http://localhost:8000"
echo "   API Docs:     http://localhost:8000/docs"
echo "   Logs:         docker-compose logs -f"
echo ""
echo "🔧 Comandos úteis:"
echo "   Parar:        docker-compose down"
echo "   Logs:         docker-compose logs -f [service_name]"
echo "   Rebuild:      ./start.sh clean"
echo "   Status:       docker-compose ps"
echo ""