# services/websocket.py
from typing import Dict, List, Any, Optional
import json
import logging
import asyncio
from fastapi import WebSocket, WebSocketDisconnect
from datetime import datetime

logger = logging.getLogger(__name__)

class ConnectionManager:
    """
    Gerenciador de conexões WebSocket para eventos em tempo real
    Implementa multi-tenancy separando conexões por organização
    """
    
    def __init__(self):
        # Dicionário organizado por organization_id -> lista de conexões WebSocket
        self.active_connections: Dict[str, List[WebSocket]] = {}
        # Rastreamento de clientes para análise e depuração
        self.client_info: Dict[WebSocket, Dict[str, Any]] = {}
        
    async def connect(self, websocket: WebSocket, organization_id: str, client_id: Optional[str] = None):
        """
        Aceitar conexão WebSocket e armazenar metadados
        
        Args:
            websocket: Objeto WebSocket da conexão
            organization_id: ID da organização para multi-tenancy
            client_id: ID opcional do cliente para rastreamento
        """
        await websocket.accept()
        
        # Inicializar lista para organização se não existir
        if organization_id not in self.active_connections:
            self.active_connections[organization_id] = []
            
        # Adicionar conexão à lista da organização
        self.active_connections[organization_id].append(websocket)
        
        # Armazenar metadados do cliente
        self.client_info[websocket] = {
            "organization_id": organization_id,
            "client_id": client_id or "anonymous",
            "connected_at": datetime.now().isoformat(),
            "last_activity": datetime.now().isoformat(),
        }
        
        # Log da conexão
        logger.info(
            f"WebSocket conectado: org_id={organization_id}, "
            f"client_id={client_id or 'anonymous'}, "
            f"total_connections={len(self.active_connections[organization_id])}"
        )
    
    def disconnect(self, websocket: WebSocket):
        """
        Remover conexão WebSocket após desconexão
        
        Args:
            websocket: Objeto WebSocket da conexão
        """
        # Recuperar metadados antes de remover
        client_data = self.client_info.get(websocket, {"organization_id": "unknown"})
        organization_id = client_data.get("organization_id")
        
        # Remover da lista de conexões ativas
        if organization_id in self.active_connections:
            if websocket in self.active_connections[organization_id]:
                self.active_connections[organization_id].remove(websocket)
                
                # Se não houver mais conexões para a organização, limpar a entrada
                if not self.active_connections[organization_id]:
                    del self.active_connections[organization_id]
        
        # Remover metadados do cliente
        if websocket in self.client_info:
            del self.client_info[websocket]
            
        # Log da desconexão
        logger.info(
            f"WebSocket desconectado: org_id={organization_id}, "
            f"client_id={client_data.get('client_id', 'unknown')}"
        )
    
    async def broadcast_event(self, organization_id: str, event_data: dict):
        """
        Enviar evento em tempo real para todos os clientes da organização
        
        Args:
            organization_id: ID da organização para multi-tenancy
            event_data: Dados do evento a serem enviados
        """
        if organization_id in self.active_connections:
            # Preparar a mensagem como JSON
            message = json.dumps({
                "type": "event",
                "data": event_data,
                "timestamp": datetime.now().isoformat()
            })
            
            # Enviar para todas as conexões da organização
            disconnected = []
            for connection in self.active_connections[organization_id]:
                try:
                    await connection.send_text(message)
                    # Atualizar última atividade
                    if connection in self.client_info:
                        self.client_info[connection]["last_activity"] = datetime.now().isoformat()
                except RuntimeError:
                    # Marcar para remoção se a conexão estiver fechada
                    disconnected.append(connection)
                    logger.warning(f"Erro ao enviar mensagem para WebSocket, marcando para remoção")
            
            # Remover conexões fechadas
            for conn in disconnected:
                self.disconnect(conn)
                
            logger.debug(
                f"Evento broadcast para {len(self.active_connections[organization_id])} "
                f"conexões da organização {organization_id}"
            )
    
    async def broadcast_system_message(self, organization_id: str, message: str, level: str = "info"):
        """
        Enviar mensagem de sistema para todos os clientes da organização
        
        Args:
            organization_id: ID da organização para multi-tenancy
            message: Mensagem a ser enviada
            level: Nível da mensagem (info, warning, error)
        """
        await self.broadcast_event(organization_id, {
            "type": "system_message",
            "message": message,
            "level": level
        })
    
    async def send_personal_message(self, websocket: WebSocket, message: dict):
        """
        Enviar mensagem pessoal para um cliente específico
        
        Args:
            websocket: Objeto WebSocket do cliente
            message: Mensagem a ser enviada
        """
        try:
            await websocket.send_json(message)
            # Atualizar última atividade
            if websocket in self.client_info:
                self.client_info[websocket]["last_activity"] = datetime.now().isoformat()
        except RuntimeError:
            # Remover conexão se estiver fechada
            self.disconnect(websocket)
            logger.warning(f"Erro ao enviar mensagem pessoal, conexão removida")
    
    def get_connections_count(self, organization_id: Optional[str] = None) -> int:
        """
        Obter contagem de conexões ativas
        
        Args:
            organization_id: ID da organização opcional
            
        Returns:
            Número de conexões ativas (total ou por organização)
        """
        if organization_id:
            return len(self.active_connections.get(organization_id, []))
        
        # Contagem total de todas as organizações
        return sum(len(connections) for connections in self.active_connections.values())
    
    async def ping_all_connections(self):
        """Enviar ping para manter conexões ativas e detectar desconexões"""
        ping_message = json.dumps({"type": "ping", "timestamp": datetime.now().isoformat()})
        disconnected = []
        
        for org_id, connections in self.active_connections.items():
            for connection in connections:
                try:
                    await connection.send_text(ping_message)
                except (RuntimeError, WebSocketDisconnect):
                    # Marcar para remoção
                    disconnected.append((org_id, connection))
                    
        # Remover conexões fechadas
        for org_id, connection in disconnected:
            if org_id in self.active_connections and connection in self.active_connections[org_id]:
                self.disconnect(connection)

# Singleton global para ser usado em toda a aplicação
connection_manager = ConnectionManager()
