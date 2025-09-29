# Validadores customizados reutilizáveis
import re
from typing import Any, Dict, List, Optional, Union
from datetime import datetime
import ipaddress
from pydantic import BaseModel, validator


def validate_ip_address(ip: str) -> str:
    """
    Validador de endereço IP (v4 ou v6)
    
    Args:
        ip: String contendo o endereço IP
        
    Returns:
        O endereço IP válido
        
    Raises:
        ValueError: Se o endereço IP não for válido
    """
    try:
        ipaddress.ip_address(ip)
        return ip
    except ValueError:
        raise ValueError(f"Endereço IP inválido: {ip}")


def validate_rtsp_url(url: str) -> str:
    """
    Validador de URL RTSP para câmeras
    
    Args:
        url: String contendo a URL RTSP
        
    Returns:
        A URL RTSP validada
        
    Raises:
        ValueError: Se a URL RTSP não estiver em formato válido
    """
    rtsp_pattern = r'^rtsp:\/\/(?:(?:[a-zA-Z0-9\$\-\_\.\+\!\*\'\(\)\,\{\}\|\\\^\~\[\]\`\<\>\#\%\"\;\:\=\?\&\@]*)(?:\:(?:[a-zA-Z0-9\$\-\_\.\+\!\*\'\(\)\,\{\}\|\\\^\~\[\]\`\<\>\#\%\"\;\:\=\?\&\@]*))?\@)?(?:[a-zA-Z0-9\-\.\_]*)(?:\:(?:[0-9]*))(?:\/(?:[a-zA-Z0-9\-\_\.\+\!\*\'\(\)\,\{\}\|\\\^\~\[\]\`\<\>\#\%\"\;\:\=\?\&]*(?:\/(?:[a-zA-Z0-9\-\_\.\+\!\*\'\(\)\,\{\}\|\\\^\~\[\]\`\<\>\#\%\"\;\:\=\?\&]*))*))?$'
    if not re.match(rtsp_pattern, url):
        raise ValueError(f"URL RTSP inválida: {url}. Formato esperado: rtsp://username:password@host:port/path")
    return url


def validate_polygon(polygon: List[Dict[str, float]]) -> List[Dict[str, float]]:
    """
    Validador de polígono (para regiões de interesse)
    
    Args:
        polygon: Lista de pontos {x, y} que formam o polígono
        
    Returns:
        O polígono validado
        
    Raises:
        ValueError: Se o polígono tiver menos de 3 pontos ou pontos inválidos
    """
    if len(polygon) < 3:
        raise ValueError("Polígono deve ter pelo menos 3 pontos")
        
    for i, point in enumerate(polygon):
        if 'x' not in point or 'y' not in point:
            raise ValueError(f"Ponto {i} inválido: deve ter coordenadas x e y")
            
        if not isinstance(point['x'], (int, float)) or not isinstance(point['y'], (int, float)):
            raise ValueError(f"Ponto {i} inválido: coordenadas devem ser números")
            
    return polygon


def validate_timerange(time_range: Dict[str, str]) -> Dict[str, str]:
    """
    Validador de intervalo de tempo (para agendamentos)
    
    Args:
        time_range: Dicionário com chaves 'start' e 'end' no formato HH:MM
        
    Returns:
        O intervalo de tempo validado
        
    Raises:
        ValueError: Se o formato não for HH:MM ou se o início for depois do fim
    """
    if 'start' not in time_range or 'end' not in time_range:
        raise ValueError("Intervalo de tempo deve ter horários de início e fim")
        
    time_pattern = r'^([01]\d|2[0-3]):([0-5]\d)$'
    
    if not re.match(time_pattern, time_range['start']):
        raise ValueError(f"Horário de início inválido: {time_range['start']}. Use o formato HH:MM")
        
    if not re.match(time_pattern, time_range['end']):
        raise ValueError(f"Horário de fim inválido: {time_range['end']}. Use o formato HH:MM")
    
    # Validar que o horário de início é anterior ao fim
    start_hour, start_minute = map(int, time_range['start'].split(':'))
    end_hour, end_minute = map(int, time_range['end'].split(':'))
    
    start_minutes = start_hour * 60 + start_minute
    end_minutes = end_hour * 60 + end_minute
    
    if start_minutes >= end_minutes:
        raise ValueError("Horário de início deve ser anterior ao horário de fim")
        
    return time_range


def validate_cron_expression(cron: str) -> str:
    """
    Validador de expressão cron (para agendamentos)
    
    Args:
        cron: String contendo expressão cron
        
    Returns:
        A expressão cron validada
        
    Raises:
        ValueError: Se a expressão cron não estiver em formato válido
    """
    # Validação simples de formato: minuto hora dia mês dia_semana
    parts = cron.split()
    if len(parts) != 5:
        raise ValueError("Expressão cron deve ter 5 campos: minuto hora dia mês dia_semana")
        
    patterns = [
        r'^(\*|\d+|\d+-\d+|\d+/\d+|\d+,\d+)$',  # minuto
        r'^(\*|\d+|\d+-\d+|\d+/\d+|\d+,\d+)$',  # hora
        r'^(\*|\d+|\d+-\d+|\d+/\d+|\d+,\d+)$',  # dia
        r'^(\*|\d+|\d+-\d+|\d+/\d+|\d+,\d+|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)$',  # mês
        r'^(\*|\d+|\d+-\d+|\d+/\d+|\d+,\d+|sun|mon|tue|wed|thu|fri|sat)$',  # dia_semana
    ]
    
    for i, (part, pattern) in enumerate(zip(parts, patterns)):
        if not re.match(pattern, part, re.IGNORECASE):
            raise ValueError(f"Campo {i+1} da expressão cron inválido: {part}")
            
    return cron


class DateRangeValidator(BaseModel):
    """Modelo para validação de intervalo de datas"""
    start_date: datetime
    end_date: datetime
    
    @validator('end_date')
    def validate_date_range(cls, v, values):
        if 'start_date' in values and v < values['start_date']:
            raise ValueError("Data final deve ser posterior à data inicial")
        return v


# Validador customizado para JSON, garantindo conformidade com o esquema JSONB do PostgreSQL
def validate_jsonb_data(data: Any) -> Any:
    """
    Validador de dados para campos JSONB do PostgreSQL
    
    Args:
        data: Qualquer dado a ser armazenado como JSONB
        
    Returns:
        Os dados validados
        
    Raises:
        ValueError: Se os dados não forem serializáveis para JSON
    """
    try:
        import json
        # Tenta serializar e deserializar para garantir conformidade com JSON
        json_str = json.dumps(data)
        json.loads(json_str)
        return data
    except (TypeError, ValueError) as e:
        raise ValueError(f"Dados não são serializáveis para JSON: {str(e)}")
