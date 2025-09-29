# core/logging.py
import json
import logging
import sys
from datetime import datetime
from typing import Any, Dict, Optional, Union

from pythonjsonlogger import jsonlogger


class CustomJsonFormatter(jsonlogger.JsonFormatter):
    """
    Formatador personalizado para gerar logs em formato JSON com campos adicionais.
    """
    
    def add_fields(self, log_record: Dict[str, Any], record: logging.LogRecord, message_dict: Dict[str, Any]) -> None:
        """
        Adiciona campos personalizados ao registro de log.
        
        Args:
            log_record: O registro de log em formato dict
            record: O objeto LogRecord original
            message_dict: O dicionário de mensagem extraído da mensagem de log
        """
        super().add_fields(log_record, record, message_dict)
        
        # Adicionar campos padrão que queremos em todos os logs
        log_record["timestamp"] = datetime.utcnow().isoformat() + "Z"  # Formato ISO 8601 com Z para UTC
        log_record["level"] = record.levelname
        log_record["logger"] = record.name
        
        # Adicionar informações do processo
        log_record["process"] = record.process
        log_record["thread"] = record.thread
        
        # Adicionar service_name para identificar logs deste serviço em um ambiente com múltiplos serviços
        log_record["service"] = "backend-api"
        
        # Incluir stack trace para erros
        if record.exc_info and not log_record.get("exception"):
            log_record["exception"] = self.formatException(record.exc_info)


def setup_logging(
    level: str = "INFO",
    json_logs: bool = True,
    log_to_stdout: bool = True,
    log_to_file: bool = False,
    log_file_path: Optional[str] = None
) -> None:
    """
    Configura o sistema de logging com formatação JSON e handlers apropriados.
    
    Args:
        level: Nível de log (DEBUG, INFO, WARNING, ERROR, CRITICAL)
        json_logs: Se True, formata os logs em JSON; caso contrário, usa formato texto simples
        log_to_stdout: Se True, envia logs para stdout
        log_to_file: Se True, escreve logs em arquivo
        log_file_path: Caminho do arquivo de log quando log_to_file é True
    """
    root_logger = logging.getLogger()
    root_logger.setLevel(level)
    
    # Remover handlers existentes para evitar duplicação
    for handler in root_logger.handlers:
        root_logger.removeHandler(handler)
    
    # Configurar formatadores com base na preferência de formato
    if json_logs:
        formatter = CustomJsonFormatter("%(message)s")
    else:
        formatter = logging.Formatter(
            "%(asctime)s | %(levelname)s | %(name)s | %(message)s",
            datefmt="%Y-%m-%d %H:%M:%S"
        )
    
    # Configurar handler para stdout se solicitado
    if log_to_stdout:
        stdout_handler = logging.StreamHandler(sys.stdout)
        stdout_handler.setFormatter(formatter)
        root_logger.addHandler(stdout_handler)
    
    # Configurar handler para arquivo se solicitado
    if log_to_file and log_file_path:
        file_handler = logging.FileHandler(log_file_path)
        file_handler.setFormatter(formatter)
        root_logger.addHandler(file_handler)
    
    # Evitar propagação de logs de bibliotecas de terceiros
    # Pode ser personalizado com base nas necessidades
    for logger_name in ["uvicorn.access", "sqlalchemy.engine"]:
        logging.getLogger(logger_name).handlers = []
        logging.getLogger(logger_name).propagate = True
        logging.getLogger(logger_name).setLevel(level)
    
    # Configurar logs específicos para o SQLAlchemy
    # Reduzir nível para evitar logs excessivos de consultas
    logging.getLogger("sqlalchemy.engine").setLevel(logging.WARNING)
    
    # Log para confirmar que o sistema de logging foi configurado
    logger = logging.getLogger(__name__)
    logger.info(
        "Sistema de logging configurado",
        extra={
            "log_level": level,
            "json_format": json_logs,
            "log_to_stdout": log_to_stdout,
            "log_to_file": log_to_file,
            "log_file_path": log_file_path if log_to_file else None
        }
    )
