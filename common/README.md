# AIOS Common Library

Biblioteca compartilhada para o Vision Mark 7 - AIOS v2.0

Esta biblioteca contém modelos, schemas e utilitários compartilhados entre os serviços backend e ai-service.

## Estrutura

```
common/
├── README.md
├── pyproject.toml
├── aios_common/
│   ├── __init__.py
│   ├── db/
│   │   ├── __init__.py
│   │   ├── base.py          # Base class e metadata
│   │   └── models.py        # Modelos SQLAlchemy
│   ├── schemas/
│   │   ├── __init__.py
│   │   ├── device.py        # DeviceBase, DeviceCreate, DeviceInDB
│   │   ├── pipeline.py      # PipelineBase, PipelineCreate, PipelineInDB
│   │   ├── event.py         # EventBase, EventCreate, EventInDB
│   │   └── organization.py  # OrganizationBase, OrganizationInDB
│   └── utils/
│       ├── __init__.py
│       └── validators.py    # Validadores customizados reutilizáveis
```

## Instalação

```bash
pip install -e ./common
```

## Uso

```python
from aios_common import Base, TimestampMixin
from aios_common.schemas import DeviceBase, DeviceCreate
from aios_common.utils.validators import validate_rtsp_url

# Usar modelos SQLAlchemy
class MyModel(Base, TimestampMixin):
    __tablename__ = "my_models"
    # ...

# Usar schemas Pydantic
device = DeviceCreate(
    name="Camera 1",
    device_type="camera",
    rtsp_url="rtsp://example.com/stream",
    organization_id="org-123"
)

# Usar validadores
validate_rtsp_url("rtsp://camera.local:554/stream")
```

## Exemplo de Estrutura JSON para Campos JSONB

### Campo `nodes` na tabela `pipelines`:

```json
[
  {
    "id": "node_123",
    "type": "video_source",
    "custom_name": "Câmera Principal do Pátio",
    "position": { "x": 100, "y": 50 },
    "config": {
      "device_id": "uuid-da-camera",
      "fps": 30
    }
  },
  {
    "id": "node_456",
    "type": "intrusion_detection",
    "custom_name": "Detector de Invasão - Área Restrita",
    "position": { "x": 300, "y": 50 },
    "config": {
      "roi": [
        {"x": 10, "y": 10},
        {"x": 200, "y": 10},
        {"x": 200, "y": 150},
        {"x": 10, "y": 150}
      ],
      "sensitivity": 0.8,
      "min_object_size": 50
    }
  }
]
```

### Campo `metadata` na tabela `events`:

```json
{
  "confidence_score": 0.95,
  "object_class": "person",
  "bounding_box": {
    "x": 120,
    "y": 80,
    "width": 60,
    "height": 120
  },
  "frame_thumbnail": "data:image/jpeg;base64,/9j/4AAQ...",
  "additional_objects": [
    {"class": "vehicle", "confidence": 0.87}
  ]
}
```

## Contribuição

1. Adicione novos modelos em `db/models.py`
2. Adicione novos schemas em `schemas/`
3. Adicione novos validadores em `utils/validators.py`
4. Exporte classes importantes em `__init__.py`

## Desenvolvimento

```bash
# Instalar em modo desenvolvimento
pip install -e ./common

# Executar testes
pytest ./common/tests
```
