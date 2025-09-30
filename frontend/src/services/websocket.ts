import { APP_CONFIG } from '../config/app';
import { logger } from '../utils/logger';
import type { EventUpdate, DeviceUpdate, PipelineUpdate } from '../hooks/useWebSocket';

/**
 * Tipos de mensagens suportados pelo WebSocket
 */
export const WebSocketMessageType = {
  AUTH: 'auth',
  EVENT: 'event',
  DEVICE_STATUS: 'device_status',
  PIPELINE_STATUS: 'pipeline_status',
  SYSTEM: 'system',
  ERROR: 'error'
} as const;

export interface WebSocketMessageBase {
  type: WebSocketMessageType;
  timestamp: string;
  organization_id?: string;
}

export interface WebSocketEventMessage extends WebSocketMessageBase {
  type: WebSocketMessageType.EVENT;
  data: EventUpdate;
}

export interface WebSocketDeviceStatusMessage extends WebSocketMessageBase {
  type: WebSocketMessageType.DEVICE_STATUS;
  data: DeviceUpdate;
}

export interface WebSocketPipelineStatusMessage extends WebSocketMessageBase {
  type: WebSocketMessageType.PIPELINE_STATUS;
  data: PipelineUpdate;
}

export interface WebSocketSystemMessage extends WebSocketMessageBase {
  type: WebSocketMessageType.SYSTEM;
  data: {
    message: string;
    severity: 'info' | 'warning' | 'error';
  };
}

export interface WebSocketErrorMessage extends WebSocketMessageBase {
  type: WebSocketMessageType.ERROR;
  data: {
    message: string;
    code: string;
  };
}

export type WebSocketMessage =
  | WebSocketEventMessage
  | WebSocketDeviceStatusMessage
  | WebSocketPipelineStatusMessage
  | WebSocketSystemMessage
  | WebSocketErrorMessage;

export class WebSocketService {
  private static instance: WebSocketService;
  private socket: WebSocket | null = null;
  private token: string | null = null;
  private organizationId: string | null = null;
  private reconnectTimeout: number | null = null;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private eventListeners: Record<string, Array<(data: any) => void>> = {};

  // Obter instância singleton
  public static getInstance(): WebSocketService {
    if (!WebSocketService.instance) {
      WebSocketService.instance = new WebSocketService();
    }
    return WebSocketService.instance;
  }

  // Inicializar conexão
  public connect(token: string, organizationId: string): void {
    this.token = token;
    this.organizationId = organizationId;

    if (this.socket) {
      this.disconnect();
    }

    const wsUrl = `${APP_CONFIG.websocket.url}/${organizationId}`;
    this.socket = new WebSocket(wsUrl);

    this.socket.onopen = this.onOpen.bind(this);
    this.socket.onmessage = this.onMessage.bind(this);
    this.socket.onclose = this.onClose.bind(this);
    this.socket.onerror = this.onError.bind(this);

    logger.info('Iniciando conexão WebSocket', 'WebSocket', { organizationId });
  }

  // Desconectar WebSocket
  public disconnect(): void {
    if (this.socket) {
      this.socket.close();
      this.socket = null;
    }

    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout);
      this.reconnectTimeout = null;
    }

    logger.info('WebSocket desconectado', 'WebSocket');
  }

  // Eventos do WebSocket
  private onOpen(): void {
    logger.info('WebSocket conectado', 'WebSocket');
    this.reconnectAttempts = 0;
    
    // Enviar mensagem de autenticação
    this.sendAuthMessage();
  }

  private onMessage(event: MessageEvent): void {
    try {
      const message = JSON.parse(event.data) as WebSocketMessage;
      logger.debug('WebSocket mensagem recebida', 'WebSocket', { type: message.type });
      
      // Disparar evento para callbacks registrados
      this.dispatchEvent(message.type, message.data);
      
    } catch (error) {
      logger.error('Erro ao processar mensagem WebSocket', 'WebSocket', error);
    }
  }

  private onClose(event: CloseEvent): void {
    logger.info('WebSocket fechado', 'WebSocket', { code: event.code, reason: event.reason });
    
    if (event.code !== 1000) { // 1000 = fechamento normal
      this.tryReconnect();
    }
  }

  private onError(event: Event): void {
    logger.error('Erro no WebSocket', 'WebSocket', event);
  }

  // Reconexão automática
  private tryReconnect(): void {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      logger.warn('Máximo de tentativas de reconexão atingido', 'WebSocket');
      return;
    }
    
    const delay = Math.min(1000 * Math.pow(2, this.reconnectAttempts), 30000);
    
    logger.info(`Tentando reconexão em ${delay}ms`, 'WebSocket', { 
      attempt: this.reconnectAttempts + 1, 
      maxAttempts: this.maxReconnectAttempts 
    });
    
    this.reconnectTimeout = window.setTimeout(() => {
      this.reconnectAttempts++;
      
      if (this.token && this.organizationId) {
        this.connect(this.token, this.organizationId);
      }
    }, delay);
  }

  // Enviar mensagem de autenticação
  private sendAuthMessage(): void {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) {
      return;
    }
    
    const authMessage = {
      type: WebSocketMessageType.AUTH,
      timestamp: new Date().toISOString(),
      data: {
        token: this.token
      }
    };
    
    this.socket.send(JSON.stringify(authMessage));
  }

  // Enviar mensagem genérica
  public send(message: Omit<WebSocketMessage, 'timestamp'>): void {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) {
      logger.warn('Tentativa de enviar mensagem sem conexão WebSocket', 'WebSocket');
      return;
    }
    
    const fullMessage = {
      ...message,
      timestamp: new Date().toISOString()
    };
    
    this.socket.send(JSON.stringify(fullMessage));
  }

  // Registrar handler de evento
  public on(eventType: WebSocketMessageType, callback: (data: any) => void): void {
    if (!this.eventListeners[eventType]) {
      this.eventListeners[eventType] = [];
    }
    
    this.eventListeners[eventType].push(callback);
  }

  // Remover handler de evento
  public off(eventType: WebSocketMessageType, callback: (data: any) => void): void {
    if (!this.eventListeners[eventType]) {
      return;
    }
    
    this.eventListeners[eventType] = this.eventListeners[eventType].filter(
      (cb) => cb !== callback
    );
  }

  // Disparar evento
  private dispatchEvent(eventType: string, data: any): void {
    if (!this.eventListeners[eventType]) {
      return;
    }
    
    this.eventListeners[eventType].forEach((callback) => {
      try {
        callback(data);
      } catch (error) {
        logger.error('Erro em handler de evento WebSocket', 'WebSocket', error);
      }
    });
  }
