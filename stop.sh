#!/bin/bash

# AIOS v2 - Script de parada e limpeza

set -e

echo "🛑 Parando AIOS v2..."

# Parar todos os serviços
echo "📋 Parando serviços..."
docker-compose down

# Se argumento "clean" for passado, limpar volumes também
if [ "$1" == "clean" ]; then
    echo "🧹 Limpando volumes e dados..."
    docker-compose down -v
    
    # Remover imagens órfãs se solicitado
    if [ "$2" == "full" ]; then
        echo "🗑️  Removendo imagens Docker órfãs..."
        docker system prune -f
        docker volume prune -f
    fi
    
    echo "✅ Limpeza completa realizada"
else
    echo "✅ Serviços parados (dados preservados)"
fi

echo ""
echo "💡 Para iniciar novamente: ./start.sh"
echo "💡 Para limpeza completa: ./stop.sh clean full"