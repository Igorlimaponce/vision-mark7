# AIOS v2.0 - Sistema de Monitoramento Inteligente

Sistema de monitoramento com IA para processamento de vídeo em tempo real, com arquitetura multi-tenant baseada em microserviços.

## �� Arquitetura

O sistema é composto por vários serviços principais:

- **Backend API**: API REST em FastAPI para gerenciamento de recursos
- **AI Service**: Serviço de processamento de IA usando Celery
- **Frontend**: Interface de usuário em React+Vite
- **Database**: PostgreSQL com TimescaleDB para dados temporais
- **Redis**: Para cache e filas de mensagens Celery

## 🚀 Começando

### Pré-requisitos

- Docker e Docker Compose
- Python 3.10+
- Node.js 18+

### Configuração inicial

1. Clone o repositório:
   ```bash
   git clone https://github.com/igorlimaponce/vision-mark7.git
   cd vision-mark7
   ```

2. Configuração de ambiente:
   ```bash
   cp backend/.env.example backend/.env
   cp ai-service/.env.example ai-service/.env
   ```

3. Inicie o ambiente de desenvolvimento:
   ```bash
   docker-compose -f docker-compose.dev.yml up -d
   ```

4. Execute as migrações do banco de dados:
   ```bash
   docker-compose -f docker-compose.dev.yml exec backend alembic upgrade head
   ```

5. Acesse os serviços:
   - Backend API: http://localhost:8000/docs
   - Frontend: http://localhost:5173

## 📚 Estrutura do Projeto

```
vision_mark7/
├── backend/                  # API REST em FastAPI
│   ├── app/
│   │   ├── api/              # Endpoints da API
│   │   ├── core/             # Configuração e componentes principais
│   │   ├── db/               # Configuração e interação com banco de dados
│   │   ├── schemas/          # Schemas Pydantic específicos da API
│   │   └── services/         # Serviços e lógica de negócios
│   ├── alembic/              # Migrações de banco de dados
│   └── tests/                # Testes automatizados
├── ai-service/               # Serviço de processamento de IA
│   ├── app/
│   │   ├── models/           # Modelos de IA
│   │   ├── pipelines/        # Pipelines de processamento
│   │   └── tasks.py          # Tarefas Celery
│   └── tests/                # Testes automatizados
├── common/                   # Biblioteca compartilhada entre serviços
│   ├── aios_common/
│   │   ├── db/               # Modelos SQLAlchemy compartilhados
│   │   ├── schemas/          # Schemas Pydantic compartilhados
│   │   └── utils/            # Utilitários compartilhados
├── frontend/                 # Interface de usuário em React+Vite
└── docker-compose.yml        # Configuração para execução do ambiente
```

## 🛠️ Desenvolvimento

### Executando testes

```bash
# Backend
docker-compose -f docker-compose.dev.yml exec backend pytest

# AI Service
docker-compose -f docker-compose.dev.yml exec ai-service pytest
```

### Criando migrações de banco de dados

```bash
# Gerar automaticamente a migração
docker-compose -f docker-compose.dev.yml exec backend alembic revision --autogenerate -m "descrição da migração"

# Aplicar migrações
docker-compose -f docker-compose.dev.yml exec backend alembic upgrade head
```

### Logs

```bash
# Ver logs de um serviço específico
docker-compose -f docker-compose.dev.yml logs -f backend
docker-compose -f docker-compose.dev.yml logs -f ai-service
```

## 📝 API Documentation

A documentação interativa da API está disponível em:

- Swagger UI: http://localhost:8000/docs
- ReDoc: http://localhost:8000/redoc

## 🔒 Segurança

- Autenticação JWT com refresh token
- Autorização baseada em funções (RBAC)
- Multi-tenancy ao nível da organização
- Rate limiting para proteção dos endpoints

## 📈 Monitoramento

O sistema inclui endpoints para monitoramento de saúde:

- Health Check: http://localhost:8000/health

## ⚖️ Licença

Este projeto está licenciado sob a licença MIT - veja o arquivo LICENSE para mais detalhes.
