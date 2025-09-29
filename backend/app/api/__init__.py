from fastapi import APIRouter

from app.core.config import settings
from app.api.endpoints import auth, users, devices, pipelines, events


# Router principal da API
router = APIRouter(prefix=settings.API_PREFIX)

# Routers para os diferentes recursos/endpoints
router.include_router(auth.router, prefix="/auth", tags=["Autenticação"])
router.include_router(users.router, prefix="/users", tags=["Usuários"])
router.include_router(devices.router, prefix="/devices", tags=["Dispositivos"])
router.include_router(pipelines.router, prefix="/pipelines", tags=["Pipelines"])
router.include_router(events.router, prefix="/events", tags=["Eventos"])
