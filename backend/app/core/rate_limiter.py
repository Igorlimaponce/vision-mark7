# core/rate_limiter.py
import time
from typing import Callable, Dict, Optional, Tuple, Union
import logging

from fastapi import Request, Response
from starlette.middleware.base import BaseHTTPMiddleware

from .exceptions import RateLimitExceededError


logger = logging.getLogger(__name__)


class RateLimiter:
    """
    Implementação simples de um limitador de taxa usando janelas deslizantes.
    
    Atributos:
        max_requests: Número máximo de requisições permitidas dentro do período
        time_window: Período de tempo em segundos para a janela de requisições
    """
    
    def __init__(self, max_requests: int, time_window: int) -> None:
        """
        Inicializa o limitador de taxa.
        
        Args:
            max_requests: Número máximo de requisições permitidas dentro do período
            time_window: Período de tempo em segundos para a janela de requisições
        """
        self.max_requests = max_requests
        self.time_window = time_window
        self.requests: Dict[str, Dict[str, Union[int, float]]] = {}
    
    def _clean_old_requests(self, key: str) -> None:
        """
        Remove requisições antigas que estão fora da janela de tempo atual.
        
        Args:
            key: Identificador do cliente (IP + endpoint)
        """
        current_time = time.time()
        if key in self.requests:
            # Remove timestamps antigos (fora da janela atual)
            self.requests[key]["timestamps"] = [
                ts for ts in self.requests[key]["timestamps"]
                if current_time - ts < self.time_window
            ]
    
    def is_rate_limited(self, key: str) -> Tuple[bool, Optional[int]]:
        """
        Verifica se um cliente específico deve ser limitado por taxa.
        
        Args:
            key: Identificador do cliente (IP + endpoint)
            
        Returns:
            Tuple contendo:
                - bool: True se o cliente excedeu o limite, False caso contrário
                - int ou None: Tempo até que o cliente possa fazer nova requisição ou None
        """
        current_time = time.time()
        
        # Inicializa o registro para este cliente se não existir
        if key not in self.requests:
            self.requests[key] = {
                "count": 0,
                "timestamps": []
            }
        
        # Limpa requisições antigas
        self._clean_old_requests(key)
        
        # Verifica se o cliente excedeu o limite
        if len(self.requests[key]["timestamps"]) >= self.max_requests:
            # Calcula o tempo até que uma nova requisição possa ser feita
            oldest_timestamp = min(self.requests[key]["timestamps"])
            time_to_wait = int(self.time_window - (current_time - oldest_timestamp)) + 1
            return True, time_to_wait
        
        # Registra a nova requisição
        self.requests[key]["timestamps"].append(current_time)
        self.requests[key]["count"] += 1
        
        return False, None


class RateLimitMiddleware(BaseHTTPMiddleware):
    """
    Middleware para limitar a taxa de requisições para a API.
    
    Atributos:
        rate_limiter: Instância de RateLimiter que implementa a lógica de limitação
        excluded_paths: Lista de caminhos de URL que não devem ser limitados
    """
    
    def __init__(
        self,
        app,
        max_requests: int = 100,
        time_window: int = 60,
        excluded_paths: Optional[list] = None
    ) -> None:
        """
        Inicializa o middleware de limitação de taxa.
        
        Args:
            app: Aplicação FastAPI
            max_requests: Número máximo de requisições permitidas dentro do período
            time_window: Período de tempo em segundos para a janela de requisições
            excluded_paths: Lista de caminhos que devem ser excluídos do rate limiting
        """
        super().__init__(app)
        self.rate_limiter = RateLimiter(max_requests, time_window)
        self.excluded_paths = excluded_paths or ["/docs", "/redoc", "/openapi.json", "/health"]
        self.time_window = time_window
        self.max_requests = max_requests
    
    async def dispatch(self, request: Request, call_next: Callable) -> Response:
        """
        Processa a requisição e aplica a limitação de taxa conforme necessário.
        
        Args:
            request: O objeto Request
            call_next: Função para chamar o próximo middleware/endpoint
            
        Returns:
            Response: A resposta HTTP
        """
        # Verifica se o path deve ser excluído do rate limiting
        path = request.url.path
        
        if any(path.startswith(excluded) for excluded in self.excluded_paths):
            # Caminho excluído do rate limiting, passa adiante
            return await call_next(request)
        
        # Usa o IP do cliente como identificador
        # Pode ser melhorado para usar um identificador mais preciso como token JWT
        client_ip = request.client.host if request.client else "unknown"
        
        # Combina IP e caminho para criar chaves de rate limiting por endpoint e por cliente
        key = f"{client_ip}:{path}"
        global_key = f"{client_ip}:global"
        
        # Verifica limitação por endpoint específico (mais restritiva)
        is_endpoint_limited, endpoint_wait_time = self.rate_limiter.is_rate_limited(key)
        
        # Verifica limitação global (menos restritiva)
        is_global_limited, global_wait_time = self.rate_limiter.is_rate_limited(global_key)
        
        # Determina se deve limitar e qual tempo de espera usar
        is_limited = is_endpoint_limited or is_global_limited
        wait_time = None
        if is_limited:
            if is_endpoint_limited and is_global_limited:
                wait_time = max(endpoint_wait_time or 0, global_wait_time or 0)
            elif is_endpoint_limited:
                wait_time = endpoint_wait_time
            else:
                wait_time = global_wait_time
                
        if is_limited:
            logger.warning(
                f"Rate limit excedido para {client_ip}",
                extra={
                    "client_ip": client_ip,
                    "path": path,
                    "wait_time": wait_time,
                    "rate_limit": f"{self.max_requests}/{self.time_window}s"
                }
            )
            
            raise RateLimitExceededError(
                message=f"Limite de taxa excedido para {path}",
                retry_after=wait_time
            )
        
        # Se não estiver limitado, continua com o processamento normal
        return await call_next(request)


def setup_rate_limiting(
    app,
    max_requests: int = 100,
    time_window: int = 60,
    excluded_paths: Optional[list] = None
) -> None:
    """
    Configura o middleware de rate limiting para a aplicação FastAPI.
    
    Args:
        app: Aplicação FastAPI
        max_requests: Número máximo de requisições permitidas dentro do período
        time_window: Período de tempo em segundos para a janela de requisições
        excluded_paths: Lista de caminhos que devem ser excluídos do rate limiting
    """
    app.add_middleware(
        RateLimitMiddleware,
        max_requests=max_requests,
        time_window=time_window,
        excluded_paths=excluded_paths
    )
    
    logger.info(
        "Rate limiter configurado",
        extra={
            "max_requests": max_requests,
            "time_window": time_window,
            "excluded_paths": excluded_paths
        }
    )
