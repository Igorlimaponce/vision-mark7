# main.py
import logging
import os
import time
from typing import Dict, List, Union, Optional

from fastapi import Depends, FastAPI, Request, WebSocket, WebSocketDisconnect, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.middleware.trustedhost import TrustedHostMiddleware
from uuid import UUID

from app.core.error_handlers import setup_error_handlers
from app.core.logging import setup_logging
from app.core.rate_limiter import setup_rate_limiting
from app.core.config import settings
from app.core.security import verify_access_token
from app.api import router as api_router
from app.db.session import engine, Base
from app.services.websocket import connection_manager


# Configuração do logging
setup_logging(
    level=settings.LOG_LEVEL,
    json_logs=settings.JSON_LOGS,
    log_to_file=settings.LOG_TO_FILE,
    log_file_path=settings.LOG_FILE_PATH
)
logger = logging.getLogger(__name__)


class RequestLoggingMiddleware(BaseHTTPMiddleware):
    """
    Middleware para logar todas as requisições recebidas.
    """
    async def dispatch(self, request: Request, call_next):
        """
        Processa a requisição e loga detalhes da mesma.
        """
        start_time = time.time()
        
        # Registra a requisição recebida
        logger.info(
            f"Request iniciada: {request.method} {request.url.path}",
            extra={
                "method": request.method,
                "path": request.url.path,
                "client_ip": request.client.host if request.client else "unknown",
                "query_params": dict(request.query_params),
                "user_agent": request.headers.get("user-agent", "unknown"),
            }
        )
        
        # Processa a requisição
        response = await call_next(request)
        
        # Calcula o tempo de processamento
        process_time = time.time() - start_time
        
        # Registra a resposta enviada
        logger.info(
            f"Request concluída: {request.method} {request.url.path} {response.status_code}",
            extra={
                "method": request.method,
                "path": request.url.path,
                "status_code": response.status_code,
                "process_time_ms": round(process_time * 1000, 2),
            }
        )
        
        # Adiciona header com o tempo de processamento
        response.headers["X-Process-Time"] = str(process_time)
        return response


def create_tables() -> None:
    """
    Cria as tabelas no banco de dados se elas não existirem.
    """
    logger.info("Criando tabelas no banco de dados...")
    Base.metadata.create_all(bind=engine)
    logger.info("Tabelas criadas com sucesso")


def get_application() -> FastAPI:
    """
    Configura e retorna a aplicação FastAPI.
    """
    # Inicializa a aplicação
    app = FastAPI(
        title=settings.PROJECT_NAME,
        description=settings.PROJECT_DESCRIPTION,
        version=settings.VERSION,
        docs_url="/docs" if settings.ENVIRONMENT != "production" else None,
        redoc_url="/redoc" if settings.ENVIRONMENT != "production" else None,
        openapi_url="/openapi.json" if settings.ENVIRONMENT != "production" else None,
    )

    # Configuração de CORS
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.CORS_ORIGINS,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    
    # Middleware para trusted hosts
    if settings.ENVIRONMENT == "production":
        app.add_middleware(
            TrustedHostMiddleware,
            allowed_hosts=settings.ALLOWED_HOSTS,
        )
    
    # Configura o middleware de logging
    app.add_middleware(RequestLoggingMiddleware)
    
    # Configura o middleware de rate limiting
    setup_rate_limiting(
        app=app,
        max_requests=settings.RATE_LIMIT_MAX_REQUESTS,
        time_window=settings.RATE_LIMIT_WINDOW_SECONDS,
        excluded_paths=["/docs", "/redoc", "/openapi.json", "/health", "/ws"]
    )
    
    # Configura manipuladores de erro
    setup_error_handlers(app)
    
    # Registra os routers
    app.include_router(api_router)
    
    # Endpoint de health check
    @app.get("/health", tags=["Health Check"])
    async def health_check() -> Dict[str, str]:
        """
        Endpoint para verificar a saúde da aplicação.
        """
        return {"status": "ok", "version": settings.VERSION}
    
    # Endpoint WebSocket para eventos em tempo real
    @app.websocket("/ws")
    async def websocket_endpoint(
        websocket: WebSocket,
        token: str = Query(..., description="Token JWT para autenticação"),
        client_id: Optional[str] = Query(None, description="ID do cliente para rastreamento (opcional)")
    ):
        """
        Endpoint WebSocket para transmissão de eventos em tempo real.
        Requer token JWT válido para autenticação.
        """
        # Verificar token e extrair ID da organização
        try:
            token_data = verify_access_token(token)
            organization_id = str(token_data.get("org_id", ""))
            user_id = token_data.get("sub", "")
            
            if not organization_id:
                await websocket.close(code=4001, reason="Organização não identificada no token")
                return
        except Exception as e:
            logger.warning(f"Falha na autenticação WebSocket: {str(e)}")
            await websocket.close(code=4003, reason="Token inválido ou expirado")
            return
            
        # Aceitar conexão e registrar cliente
        await connection_manager.connect(
            websocket=websocket, 
            organization_id=organization_id,
            client_id=client_id or user_id
        )
        
        try:
            # Enviar mensagem de boas-vindas
            await websocket.send_json({
                "type": "connection_established",
                "message": "Conexão WebSocket estabelecida com sucesso",
                "client_id": client_id or user_id,
                "organization_id": organization_id
            })
            
            # Loop de mensagens
            while True:
                # Aguardar mensagem do cliente (pode ser um ping ou uma mensagem específica)
                data = await websocket.receive_json()
                
                # Processar mensagem recebida (opcional)
                message_type = data.get("type", "")
                
                # Responder a pings do cliente
                if message_type == "ping":
                    await websocket.send_json({
                        "type": "pong", 
                        "timestamp": time.time()
                    })
                    
        except WebSocketDisconnect:
            # Tratar desconexão
            connection_manager.disconnect(websocket)
        except Exception as e:
            # Tratar outros erros
            logger.error(f"Erro no WebSocket: {str(e)}")
            connection_manager.disconnect(websocket)
    
    # Cria as tabelas do banco de dados
    if settings.ENVIRONMENT != "test":
        create_tables()
    
    return app


app = get_application()


if __name__ == "__main__":
    # Para desenvolvimento local com uvicorn
    import uvicorn
    import time
    
    uvicorn.run(
        "app.main:app", 
        host="0.0.0.0", 
        port=8000, 
        reload=True,
        log_level=settings.LOG_LEVEL.lower()
    )
