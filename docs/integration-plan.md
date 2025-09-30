# Plano de Integração: Frontend, Backend e AI Service

Este documento descreve a arquitetura e os passos necessários para a integração completa entre os componentes do sistema AIOS v2.0: Frontend (React), Backend (FastAPI) e AI Service (Celery/Python).

## 1. Visão Geral da Arquitetura

A arquitetura do sistema é dividida em três componentes principais:

1. **Frontend (React/TypeScript)**: Interface com o usuário que consome a API REST do Backend e se conecta via WebSockets para atualizações em tempo real.

2. **Backend (FastAPI/Python)**: Núcleo da aplicação que gerencia o banco de dados, autenticação e regras de negócio. Expõe uma API REST para o Frontend e envia tarefas para o AI Service via Celery/Redis.

3. **AI Service (Python/Celery)**: Serviço responsável pelo processamento de vídeo e análise de imagem. Executa tarefas assíncronas enviadas pelo Backend e retorna resultados através de chamadas para a API do Backend.

## 2. Fluxos Principais

### 2.1. Autenticação e Autorização

1. Usuário envia credenciais para `/api/auth/login`
2. Backend valida e retorna um token JWT
3. Frontend armazena o token e o utiliza em requisições futuras
4. O token é validado pelo Backend em cada requisição
5. Para WebSockets, o token é enviado na conexão inicial

### 2.2. Gerenciamento de Dispositivos (Fleet Management)

1. Frontend solicita lista de dispositivos via `GET /api/devices/`
2. Backend consulta o banco de dados e retorna os dispositivos
3. O Frontend se conecta ao WebSocket para receber atualizações em tempo real
4. Quando um dispositivo muda de status, o Backend envia uma mensagem via WebSocket
5. O Frontend atualiza a UI sem necessidade de recarregar a página

### 2.3. Pipeline Builder e Execução

1. Usuário cria um pipeline no Frontend usando o editor visual
2. Frontend envia a estrutura do pipeline (nós e arestas) para `POST /api/pipelines/`
3. Para executar um pipeline:
   - Frontend chama `POST /api/pipelines/{id}/deploy` com parâmetros de execução
   - Backend cria uma tarefa Celery e a envia para o AI Service via Redis
   - AI Service processa o pipeline com os algoritmos de IA configurados
   - Ao detectar eventos (ex: pessoa, objeto), o AI Service chama `POST /api/events/` no Backend
   - Backend salva o evento e notifica o Frontend via WebSocket
   - Frontend atualiza o dashboard e a central de alertas em tempo real

## 3. Mapeamento de Componentes Frontend para API

| Componente Frontend | Endpoints da API | WebSocket | Descrição |
|---------------------|------------------|-----------|-----------|
| LoginPage.tsx | POST /api/auth/login | Não | Autenticação |
| FleetManagement.tsx | GET, POST, PUT /api/devices/ | Sim | Gerenciamento de dispositivos |
| PipelineBuilder.tsx | GET, POST, PUT /api/pipelines/ | Não | Editor de pipelines |
| Dashboard.tsx | GET /api/events/stats/ | Sim | Dashboard com métricas |
| AlertsPage.tsx | GET /api/events/ | Sim | Lista de alertas/eventos |
| UserManagement.tsx | GET, POST, PUT, DELETE /api/users/ | Não | Gerenciamento de usuários |

## 4. Integração do WebSocket

1. **Conexão**: Frontend estabelece conexão em `ws://backend/ws/{organization_id}`
2. **Autenticação**: Envia token JWT na primeira mensagem
3. **Formato das Mensagens**:
   ```typescript
   interface WebSocketMessage {
     type: 'event' | 'device_status' | 'pipeline_status' | 'system';
     payload: any;
     timestamp: string;
     organization_id: string;
   }
   ```
4. **Tipos de Mensagens**:
   - `event`: Novos eventos detectados pela IA
   - `device_status`: Mudanças no status dos dispositivos
   - `pipeline_status`: Atualizações de status de pipelines
   - `system`: Mensagens do sistema (manutenção, alertas, etc.)

## 5. Fluxo de Comunicação entre Backend e AI Service

1. **Envio de Tarefas**:
   - Backend cria uma tarefa Celery com detalhes do pipeline e a fonte de mídia
   - A tarefa é enviada para a fila "ai_tasks" no Redis
   - AI Service consome a tarefa da fila

2. **Execução de Pipeline**:
   - AI Service inicia o processamento do pipeline
   - Carrega os modelos de IA necessários conforme nós do pipeline
   - Processa o vídeo/imagem frame a frame
   - Aplica os algoritmos conforme configurado no pipeline

3. **Reporte de Resultados**:
   - Ao detectar eventos relevantes, AI Service faz chamadas REST para o Backend:
     - `POST /api/events/` para criar novos eventos
     - `PUT /api/pipelines/{id}` para atualizar o status do pipeline
   - Backend salva os dados no banco e notifica o Frontend via WebSocket

## 6. Ordem de Implementação Sugerida

1. **Autenticação**: Implementar login/logout e gerenciamento de tokens JWT
2. **Gerenciamento Básico**: Implementar CRUD para dispositivos e pipelines
3. **WebSocket**: Implementar comunicação em tempo real
4. **Integração AI Service**: Conectar o fluxo de execução de pipelines

## 7. Pontos de Atenção

### 7.1. Segurança
- Garantir que o token JWT seja validado em todas as requisições, incluindo WebSockets
- Implementar refresh token para melhor experiência do usuário
- Definir níveis de acesso baseados em papéis (RBAC)
- Validar inputs no Frontend e Backend para prevenir injeções

### 7.2. Multi-tenancy
- Filtrar dados por organização em todas as camadas
- Implementar middleware para validação automática de organização
- Separar WebSockets por organização para evitar vazamento de dados

### 7.3. Desempenho
- Usar cache Redis para dados frequentemente acessados
- Implementar paginação para grandes conjuntos de dados
- Otimizar consultas ao banco de dados com índices adequados
- Configurar TimescaleDB para lidar eficientemente com séries temporais

### 7.4. Tratamento de Erros
- Implementar tratamento adequado para falhas de comunicação
- Criar sistema unificado de mensagens de erro
- Implementar retry para operações críticas
- Fornecer feedback claro ao usuário

### 7.5. Monitoramento
- Adicionar logs em pontos críticos para facilitar depuração
- Implementar métricas para monitorar desempenho (Prometheus)
- Configurar alertas para falhas críticas
- Manter histórico de operações para auditoria

## 8. Detalhamento do AI Service

O AI Service é o componente responsável pelo processamento de vídeo e execução dos algoritmos de IA. Sua implementação detalhada inclui:

### 8.1. Estrutura do AI Service

```
ai-service/
  app/
    __init__.py
    celery_app.py         # Configuração do Celery
    tasks.py              # Definição das tarefas assíncronas
    models/               # Modelos pré-treinados
      yolov8/             # YOLOv8 para detecção de objetos
    pipelines/            # Implementação dos pipelines
      __init__.py
      runner.py           # Executor de pipeline
      nodes/              # Nós disponíveis para uso nos pipelines
        __init__.py
        input_nodes.py    # Nós de entrada (câmera, arquivo)
        detection_nodes.py # Nós de detecção (pessoa, veículo)
        tracking_nodes.py  # Nós de tracking de objetos
        analytics_nodes.py # Nós de análise (contagem, zonas)
        output_nodes.py    # Nós de saída (evento, armazenamento)
```

### 8.2. Fluxo de Execução de Pipeline

1. **Recebimento da tarefa**:
   ```python
   @app.task(name="execute_pipeline")
   def execute_pipeline(pipeline_id: str, execution_id: str, config: dict):
       # Iniciar execução e reportar status
       update_pipeline_status(execution_id, "running")
       
       try:
           # Obter definição do pipeline do backend
           pipeline = get_pipeline_from_backend(pipeline_id)
           
           # Configurar e executar o pipeline
           runner = PipelineRunner(pipeline, config)
           result = runner.execute()
           
           # Reportar conclusão bem-sucedida
           update_pipeline_status(execution_id, "completed", result=result)
           return result
           
       except Exception as e:
           # Reportar erro
           update_pipeline_status(execution_id, "failed", error=str(e))
           raise
   ```

2. **Execução dos nós**:
   - O `PipelineRunner` carrega cada nó dinamicamente baseado em seu tipo
   - Os nós são executados na ordem definida pelas arestas
   - Os resultados intermediários são passados entre nós

3. **Detecção de eventos**:
   - Quando um nó de análise detecta um evento relevante:
     ```python
     def report_event(self, event_data):
         # Criar evento no backend via API
         event = {
             "device_id": self.config.get("device_id"),
             "pipeline_id": self.pipeline_id,
             "pipeline_execution_id": self.execution_id,
             "event_type": event_data["type"],
             "severity": event_data["severity"],
             "timestamp": datetime.now().isoformat(),
             "data": event_data["data"],
             "image_url": self._save_event_image(event_data)
         }
         
         # Enviar para o backend via API REST
         response = requests.post(
             f"{settings.BACKEND_URL}/api/events/",
             json=event,
             headers={"Authorization": f"Bearer {settings.API_TOKEN}"}
         )
         
         return response.json()
     ```

### 8.3. Integração com Modelos de IA

O AI Service integra diferentes modelos de IA, como:

1. **YOLOv8** para detecção de objetos (pessoas, veículos, etc.)
2. **DeepSORT** para tracking de objetos ao longo do tempo
3. **Classificadores customizados** para análises específicas

Exemplo de implementação de um nó de detecção:

```python
class ObjectDetectionNode(BaseNode):
    """Nó para detecção de objetos usando YOLOv8"""
    
    def setup(self):
        # Carregar modelo YOLOv8 com base nas configurações
        model_size = self.config.get("model_size", "n")
        self.model = YOLO(f"yolov8{model_size}.pt")
        
        # Configurar classes de interesse
        self.classes = self.config.get("classes", None)
        self.confidence = self.config.get("confidence", 0.25)
        
    def process(self, inputs):
        # Obter frame de vídeo da entrada
        frame = inputs.get("frame")
        if frame is None:
            return None
            
        # Executar detecção
        results = self.model(
            frame, 
            conf=self.confidence,
            classes=self.classes
        )
        
        # Processar resultados
        detections = []
        for r in results[0].boxes.data.cpu().numpy():
            x1, y1, x2, y2, conf, cls = r
            detections.append({
                "bbox": [int(x1), int(y1), int(x2), int(y2)],
                "confidence": float(conf),
                "class": int(cls),
                "class_name": self.model.names[int(cls)]
            })
            
        # Retornar detecções para o próximo nó
        return {
            "frame": frame,
            "detections": detections
        }
```

## 9. Próximos Passos

1. Implementar serviço de autenticação no Frontend usando o hook `useAuth`
2. Configurar serviço de WebSocket para comunicação em tempo real
3. Integrar os componentes do Dashboard com a API de eventos
4. Conectar Pipeline Builder ao endpoint de criação/execução de pipelines
5. Implementar tratamento de erros e feedback ao usuário
6. Configurar a integração do AI Service com os modelos de IA