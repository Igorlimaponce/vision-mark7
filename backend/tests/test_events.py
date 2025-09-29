# tests/test_events.py
import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession
from uuid import UUID, uuid4
from datetime import datetime, timedelta

from aios_common.db.models import Event, Organization, User
from app.api.endpoints.events import create_event


@pytest.fixture
async def sample_organization(db: AsyncSession):
    """Cria uma organização de teste."""
    org = Organization(
        id=uuid4(),
        name="Test Organization",
        display_name="Test Org",
        is_active=True
    )
    db.add(org)
    await db.commit()
    await db.refresh(org)
    return org


@pytest.fixture
async def sample_user(db: AsyncSession, sample_organization: Organization):
    """Cria um usuário de teste."""
    user = User(
        id=uuid4(),
        email="test@example.com",
        hashed_password="hashed_password",
        full_name="Test User",
        is_superuser=False,
        is_active=True,
        role="admin",
        organization_id=sample_organization.id
    )
    db.add(user)
    await db.commit()
    await db.refresh(user)
    return user


@pytest.fixture
async def sample_events(db: AsyncSession, sample_organization: Organization):
    """Cria eventos de teste."""
    events = []
    
    for i in range(5):
        event = Event(
            id=uuid4(),
            event_type="test_event",
            severity="info" if i % 2 == 0 else "warning",
            message=f"Test event {i}",
            details={"test": f"data_{i}"},
            timestamp=datetime.utcnow() - timedelta(hours=i),
            organization_id=sample_organization.id
        )
        db.add(event)
        events.append(event)
    
    await db.commit()
    
    for event in events:
        await db.refresh(event)
    
    return events


@pytest.mark.asyncio
async def test_list_events(
    client: AsyncClient, 
    superuser_token: dict, 
    sample_events: list[Event]
):
    """Testa a listagem de eventos."""
    response = await client.get("/api/events/", headers=superuser_token)
    
    assert response.status_code == 200
    data = response.json()
    assert isinstance(data, list)
    assert len(data) == 5


@pytest.mark.asyncio
async def test_get_event(
    client: AsyncClient, 
    superuser_token: dict, 
    sample_events: list[Event]
):
    """Testa a obtenção de um evento específico."""
    event_id = str(sample_events[0].id)
    response = await client.get(f"/api/events/{event_id}", headers=superuser_token)
    
    assert response.status_code == 200
    data = response.json()
    assert data["id"] == event_id
    assert "details" in data


@pytest.mark.asyncio
async def test_create_event(
    client: AsyncClient, 
    superuser_token: dict, 
    sample_organization: Organization
):
    """Testa a criação de um evento."""
    event_data = {
        "event_type": "test_creation",
        "severity": "warning",
        "message": "Test event creation",
        "details": {"test": "data"},
        "organization_id": str(sample_organization.id)
    }
    
    response = await client.post("/api/events/", json=event_data, headers=superuser_token)
    
    assert response.status_code == 201
    data = response.json()
    assert data["event_type"] == "test_creation"
    assert data["severity"] == "warning"
    assert data["message"] == "Test event creation"


@pytest.mark.asyncio
async def test_get_event_stats(
    client: AsyncClient, 
    superuser_token: dict, 
    sample_events: list[Event]
):
    """Testa as estatísticas de eventos."""
    response = await client.get("/api/events/stats/count", headers=superuser_token)
    
    assert response.status_code == 200
    data = response.json()
    assert "total" in data
    assert "by_severity" in data
    assert "by_type" in data


@pytest.mark.asyncio
async def test_unauthorized_access(client: AsyncClient):
    """Testa acesso não autorizado."""
    response = await client.get("/api/events/")
    assert response.status_code == 401
