# core/exceptions.py
from typing import Any, Dict, List, Optional, Union
from fastapi import HTTPException, status


class BaseAPIException(HTTPException):
    """
    Exceção base para todas as exceções da API.
    Estende HTTPException do FastAPI para padronização de erros.
    """
    def __init__(
        self,
        status_code: int,
        detail: Any = None,
        headers: Optional[Dict[str, str]] = None,
        error_code: Optional[str] = None,
    ) -> None:
        super().__init__(status_code=status_code, detail=detail, headers=headers)
        self.error_code = error_code


class ResourceNotFoundError(BaseAPIException):
    """
    Exceção para recursos não encontrados.
    Retorna um status code 404 Not Found.
    
    Args:
        resource: Tipo de recurso (ex: "user", "device", "pipeline")
        resource_id: ID do recurso que não foi encontrado
        message: Mensagem de erro opcional personalizada
    """
    def __init__(
        self,
        resource: str,
        resource_id: str,
        message: Optional[str] = None
    ) -> None:
        detail = message or f"{resource} com id {resource_id} não encontrado"
        super().__init__(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=detail,
            error_code=f"{resource.upper()}_NOT_FOUND"
        )


class UnauthorizedError(BaseAPIException):
    """
    Exceção para erros de autenticação.
    Retorna um status code 401 Unauthorized.
    
    Args:
        message: Mensagem de erro opcional personalizada
    """
    def __init__(self, message: Optional[str] = None) -> None:
        detail = message or "Não foi possível validar as credenciais"
        super().__init__(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=detail,
            headers={"WWW-Authenticate": "Bearer"},
            error_code="AUTHENTICATION_FAILED"
        )


class ForbiddenError(BaseAPIException):
    """
    Exceção para acesso negado.
    Retorna um status code 403 Forbidden.
    
    Args:
        message: Mensagem de erro opcional personalizada
        resource: Tipo de recurso (opcional)
        required_permission: Permissão necessária (opcional)
    """
    def __init__(
        self,
        message: Optional[str] = None,
        resource: Optional[str] = None,
        required_permission: Optional[str] = None
    ) -> None:
        detail = message
        if not detail and resource and required_permission:
            detail = f"Permissão negada para {required_permission} no recurso {resource}"
        elif not detail:
            detail = "Permissão negada para esta operação"
            
        super().__init__(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=detail,
            error_code="PERMISSION_DENIED"
        )


class ValidationError(BaseAPIException):
    """
    Exceção para erros de validação.
    Retorna um status code 422 Unprocessable Entity.
    
    Args:
        errors: Lista de erros de validação
        message: Mensagem de erro opcional personalizada
    """
    def __init__(
        self,
        errors: List[Dict[str, Any]],
        message: Optional[str] = None
    ) -> None:
        detail = {
            "message": message or "Erro de validação nos dados fornecidos",
            "errors": errors
        }
        super().__init__(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=detail,
            error_code="VALIDATION_ERROR"
        )


class DatabaseError(BaseAPIException):
    """
    Exceção para erros de banco de dados.
    Retorna um status code 500 Internal Server Error.
    
    Args:
        message: Mensagem de erro opcional personalizada
        original_error: Erro original (opcional)
    """
    def __init__(
        self,
        message: Optional[str] = None,
        original_error: Optional[Exception] = None
    ) -> None:
        detail = message or "Erro ao acessar o banco de dados"
        if original_error and not message:
            detail = f"Erro de banco de dados: {str(original_error)}"
            
        super().__init__(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=detail,
            error_code="DATABASE_ERROR"
        )


class ConflictError(BaseAPIException):
    """
    Exceção para conflitos (por exemplo, recurso já existe).
    Retorna um status code 409 Conflict.
    
    Args:
        message: Mensagem de erro
        field: Campo que causou o conflito (opcional)
    """
    def __init__(
        self,
        message: str,
        field: Optional[str] = None
    ) -> None:
        detail = message
        if field:
            detail = f"{message} (campo: {field})"
            
        super().__init__(
            status_code=status.HTTP_409_CONFLICT,
            detail=detail,
            error_code="CONFLICT_ERROR"
        )


class RateLimitExceededError(BaseAPIException):
    """
    Exceção para quando o limite de taxa é excedido.
    Retorna um status code 429 Too Many Requests.
    
    Args:
        message: Mensagem de erro opcional personalizada
        retry_after: Segundos até que o cliente possa tentar novamente
    """
    def __init__(
        self,
        message: Optional[str] = None,
        retry_after: Optional[int] = None
    ) -> None:
        detail = message or "Limite de requisições excedido"
        headers = {}
        
        if retry_after:
            headers["Retry-After"] = str(retry_after)
            detail = f"{detail}. Tente novamente em {retry_after} segundo(s)."
            
        super().__init__(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=detail,
            headers=headers,
            error_code="RATE_LIMIT_EXCEEDED"
        )


class ExternalServiceError(BaseAPIException):
    """
    Exceção para erros em serviços externos (AI Service, etc).
    Retorna um status code 502 Bad Gateway ou 503 Service Unavailable.
    
    Args:
        message: Mensagem de erro
        service_name: Nome do serviço externo
        is_unavailable: Se o serviço está indisponível (vs erro de resposta)
    """
    def __init__(
        self,
        message: str,
        service_name: str,
        is_unavailable: bool = False
    ) -> None:
        detail = f"Erro ao comunicar com serviço externo '{service_name}': {message}"
        status_code = status.HTTP_503_SERVICE_UNAVAILABLE if is_unavailable else status.HTTP_502_BAD_GATEWAY
        error_code = f"{service_name.upper()}_{'UNAVAILABLE' if is_unavailable else 'ERROR'}"
        
        super().__init__(
            status_code=status_code,
            detail=detail,
            error_code=error_code
        )
