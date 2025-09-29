# core/error_handlers.py
import traceback
from typing import Any, Dict, Optional, Union
import logging

from fastapi import FastAPI, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import ValidationError as PydanticValidationError
from sqlalchemy.exc import SQLAlchemyError

from .exceptions import BaseAPIException, DatabaseError, ValidationError


logger = logging.getLogger(__name__)


def format_validation_error(error: RequestValidationError) -> Dict[str, Any]:
    """
    Formata os erros de validação do FastAPI/Pydantic para um formato padronizado.
    
    Args:
        error: Objeto RequestValidationError do FastAPI
        
    Returns:
        Dict com mensagem e lista de erros formatados
    """
    error_details = []
    
    for err in error.errors():
        field = ".".join(str(loc) for loc in err["loc"] if loc != "body")
        error_details.append({
            "field": field,
            "message": err["msg"],
            "type": err["type"]
        })
    
    return {
        "message": "Erro de validação nos dados fornecidos",
        "errors": error_details
    }


def setup_error_handlers(app: FastAPI) -> None:
    """
    Configura os manipuladores de erro para a aplicação FastAPI.
    
    Args:
        app: Instância do FastAPI
    """
    
    @app.exception_handler(BaseAPIException)
    async def handle_base_api_exception(request: Request, exc: BaseAPIException) -> JSONResponse:
        """
        Manipulador para todas as exceções que derivam de BaseAPIException.
        """
        response = {
            "status_code": exc.status_code,
            "error_code": exc.error_code,
            "detail": exc.detail
        }
        
        # Registra erros do servidor (500+)
        if exc.status_code >= 500:
            logger.error(
                f"Erro interno: {exc.detail}",
                extra={
                    "status_code": exc.status_code,
                    "error_code": exc.error_code,
                    "path": request.url.path,
                    "method": request.method,
                }
            )
        else:
            # Log de nível info para outros erros (cliente - 4xx)
            logger.info(
                f"Erro do cliente: {exc.detail}",
                extra={
                    "status_code": exc.status_code,
                    "error_code": exc.error_code,
                    "path": request.url.path,
                    "method": request.method,
                }
            )
        
        return JSONResponse(
            status_code=exc.status_code,
            content=response,
            headers=exc.headers,
        )
    
    @app.exception_handler(RequestValidationError)
    async def handle_validation_error(request: Request, exc: RequestValidationError) -> JSONResponse:
        """
        Manipulador para erros de validação de request do FastAPI.
        """
        formatted_errors = format_validation_error(exc)
        
        logger.info(
            "Erro de validação de dados",
            extra={
                "path": request.url.path,
                "method": request.method,
                "errors": formatted_errors["errors"]
            }
        )
        
        return JSONResponse(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            content={
                "status_code": status.HTTP_422_UNPROCESSABLE_ENTITY,
                "error_code": "VALIDATION_ERROR",
                "detail": formatted_errors
            }
        )
    
    @app.exception_handler(PydanticValidationError)
    async def handle_pydantic_validation_error(request: Request, exc: PydanticValidationError) -> JSONResponse:
        """
        Manipulador para erros de validação do Pydantic.
        """
        error_details = []
        
        for err in exc.errors():
            field = ".".join(str(loc) for loc in err["loc"])
            error_details.append({
                "field": field,
                "message": err["msg"],
                "type": err["type"]
            })
            
        logger.info(
            "Erro de validação de modelo Pydantic",
            extra={
                "path": request.url.path,
                "method": request.method,
                "errors": error_details
            }
        )
            
        return JSONResponse(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            content={
                "status_code": status.HTTP_422_UNPROCESSABLE_ENTITY,
                "error_code": "VALIDATION_ERROR",
                "detail": {
                    "message": "Erro de validação nos dados fornecidos",
                    "errors": error_details
                }
            }
        )
    
    @app.exception_handler(SQLAlchemyError)
    async def handle_sqlalchemy_error(request: Request, exc: SQLAlchemyError) -> JSONResponse:
        """
        Manipulador para erros de SQLAlchemy.
        """
        # Cria exceção do tipo DatabaseError para padronização
        db_error = DatabaseError(original_error=exc)
        
        logger.error(
            f"Erro de banco de dados: {str(exc)}",
            extra={
                "path": request.url.path,
                "method": request.method,
                "exception": traceback.format_exc()
            }
        )
        
        return JSONResponse(
            status_code=db_error.status_code,
            content={
                "status_code": db_error.status_code,
                "error_code": db_error.error_code,
                "detail": db_error.detail
            }
        )
    
    @app.exception_handler(Exception)
    async def handle_general_exception(request: Request, exc: Exception) -> JSONResponse:
        """
        Manipulador para exceções não tratadas.
        Funciona como um fallback para qualquer exceção não capturada por outros manipuladores.
        """
        logger.error(
            f"Exceção não tratada: {str(exc)}",
            extra={
                "path": request.url.path,
                "method": request.method,
                "exception": traceback.format_exc()
            }
        )
        
        return JSONResponse(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            content={
                "status_code": status.HTTP_500_INTERNAL_SERVER_ERROR,
                "error_code": "INTERNAL_SERVER_ERROR",
                "detail": "Ocorreu um erro interno no servidor."
            }
        )
