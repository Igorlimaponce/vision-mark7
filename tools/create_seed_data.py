#!/usr/bin/env python3
# -*- coding: utf-8 -*-

"""
Script para criar dados iniciais (seed) para o ambiente de desenvolvimento.
Este script cria usuários, organizações, dispositivos e pipelines de exemplo.
"""

import asyncio
import os
import sys
import random
from datetime import datetime, timedelta
from uuid import uuid4

# Adicionar diretórios ao path para importar módulos
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "../backend")))
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "../common")))

# Importações do projeto
from backend.app.core.config import settings
from backend.app.core.security import get_password_hash
from backend.app.db.session import AsyncSessionLocal, init_db
from common.aios_common.db.models import User, Organization, Device, Pipeline, Event

# Configurações
NUM_ORGANIZATIONS = 2
NUM_USERS_PER_ORG = 3
NUM_DEVICES_PER_ORG = 5
NUM_PIPELINES_PER_ORG = 3
NUM_EVENTS_PER_DEVICE = 20


async def create_organizations():
    """Cria organizações de exemplo."""
    print("Criando organizações...")
    async with AsyncSessionLocal() as session:
        orgs = []
        for i in range(1, NUM_ORGANIZATIONS + 1):
            org = Organization(
                name=f"Organização {i}",
                description=f"Descrição da Organização {i}",
                active=True,
                created_at=datetime.utcnow(),
                updated_at=datetime.utcnow(),
            )
            session.add(org)
            orgs.append(org)
        
        await session.commit()
        for org in orgs:
            await session.refresh(org)
        
        return orgs


async def create_users(organizations):
    """Cria usuários de exemplo para cada organização."""
    print("Criando usuários...")
    async with AsyncSessionLocal() as session:
        users = []
        for org in organizations:
            # Criar um usuário administrador para a organização
            admin = User(
                email=f"admin@org{org.id}.com",
                hashed_password=get_password_hash("password"),
                full_name=f"Admin Org {org.id}",
                organization_id=org.id,
                is_active=True,
                is_superuser=True,
                created_at=datetime.utcnow(),
                updated_at=datetime.utcnow(),
            )
            session.add(admin)
            users.append(admin)
            
            # Criar usuários regulares
            for i in range(1, NUM_USERS_PER_ORG):
                user = User(
                    email=f"user{i}@org{org.id}.com",
                    hashed_password=get_password_hash("password"),
                    full_name=f"User {i} Org {org.id}",
                    organization_id=org.id,
                    is_active=True,
                    is_superuser=False,
                    created_at=datetime.utcnow(),
                    updated_at=datetime.utcnow(),
                )
                session.add(user)
                users.append(user)
        
        await session.commit()
        return users


async def create_devices(organizations):
    """Cria dispositivos de exemplo para cada organização."""
    print("Criando dispositivos...")
    async with AsyncSessionLocal() as session:
        devices = []
        for org in organizations:
            for i in range(1, NUM_DEVICES_PER_ORG + 1):
                device_id = str(uuid4())
                device = Device(
                    id=device_id,
                    name=f"Dispositivo {i} - Org {org.id}",
                    description=f"Descrição do dispositivo {i}",
                    model="Câmera IP",
                    serial_number=f"SN-{org.id}-{i}-{device_id[:8]}",
                    firmware_version="1.0.0",
                    ip_address=f"192.168.1.{(org.id-1)*100 + i}",
                    mac_address=f"00:11:22:33:{org.id:02d}:{i:02d}",
                    status="online" if i % 3 != 0 else "offline",
                    organization_id=org.id,
                    created_at=datetime.utcnow(),
                    updated_at=datetime.utcnow(),
                    last_seen=datetime.utcnow() - timedelta(minutes=random.randint(0, 60)),
                )
                session.add(device)
                devices.append(device)
        
        await session.commit()
        for device in devices:
            await session.refresh(device)
        
        return devices


async def create_pipelines(organizations):
    """Cria pipelines de exemplo para cada organização."""
    print("Criando pipelines...")
    async with AsyncSessionLocal() as session:
        pipelines = []
        pipeline_types = ["Detecção de Pessoas", "Reconhecimento Facial", "Contagem de Veículos"]
        
        for org in organizations:
            for i in range(1, NUM_PIPELINES_PER_ORG + 1):
                pipeline_type = pipeline_types[i % len(pipeline_types)]
                config = {
                    "nodes": [
                        {
                            "id": "input_node",
                            "type": "input",
                            "name": "Entrada",
                            "config": {"source_type": "rtsp"}
                        },
                        {
                            "id": "process_node",
                            "type": "processor",
                            "name": pipeline_type,
                            "config": {"model": "yolov8n"}
                        },
                        {
                            "id": "output_node",
                            "type": "output",
                            "name": "Saída",
                            "config": {"save_events": True}
                        }
                    ],
                    "edges": [
                        {"source": "input_node", "target": "process_node"},
                        {"source": "process_node", "target": "output_node"}
                    ]
                }
                
                pipeline = Pipeline(
                    name=f"{pipeline_type} {i}",
                    description=f"Pipeline de {pipeline_type.lower()} {i}",
                    type=pipeline_type,
                    status="active" if i % 2 == 0 else "inactive",
                    config=config,
                    version=f"1.{i}.0",
                    organization_id=org.id,
                    created_at=datetime.utcnow(),
                    updated_at=datetime.utcnow(),
                )
                session.add(pipeline)
                pipelines.append(pipeline)
        
        await session.commit()
        for pipeline in pipelines:
            await session.refresh(pipeline)
        
        return pipelines


async def create_events(devices, pipelines):
    """Cria eventos de exemplo para cada dispositivo."""
    print("Criando eventos...")
    async with AsyncSessionLocal() as session:
        events = []
        event_types = ["person_detected", "face_recognized", "vehicle_counted", "motion_detected"]
        
        for device in devices:
            # Selecionar um pipeline da mesma organização
            org_pipelines = [p for p in pipelines if p.organization_id == device.organization_id]
            if not org_pipelines:
                continue
                
            for i in range(NUM_EVENTS_PER_DEVICE):
                # Data aleatória nas últimas 24 horas
                event_time = datetime.utcnow() - timedelta(
                    hours=random.randint(0, 23),
                    minutes=random.randint(0, 59),
                    seconds=random.randint(0, 59)
                )
                
                pipeline = random.choice(org_pipelines)
                event_type = random.choice(event_types)
                
                # Dados do evento dependendo do tipo
                if event_type == "person_detected":
                    data = {
                        "confidence": round(random.uniform(0.6, 0.99), 2),
                        "bbox": [random.randint(0, 100), random.randint(0, 100), 
                                random.randint(100, 200), random.randint(100, 200)],
                        "track_id": random.randint(1, 10),
                        "person_count": random.randint(1, 5)
                    }
                elif event_type == "face_recognized":
                    data = {
                        "confidence": round(random.uniform(0.7, 0.99), 2),
                        "bbox": [random.randint(0, 100), random.randint(0, 100), 
                                random.randint(100, 200), random.randint(100, 200)],
                        "person_id": f"person_{random.randint(1, 10)}",
                        "name": f"Pessoa {random.randint(1, 10)}"
                    }
                elif event_type == "vehicle_counted":
                    data = {
                        "confidence": round(random.uniform(0.6, 0.99), 2),
                        "bbox": [random.randint(0, 100), random.randint(0, 100), 
                                random.randint(100, 200), random.randint(100, 200)],
                        "vehicle_type": random.choice(["car", "truck", "bus", "motorcycle"]),
                        "count": random.randint(1, 5)
                    }
                else:  # motion_detected
                    data = {
                        "confidence": round(random.uniform(0.5, 0.95), 2),
                        "region": [random.randint(0, 100), random.randint(0, 100), 
                                  random.randint(100, 200), random.randint(100, 200)],
                        "magnitude": round(random.uniform(0.1, 0.9), 2)
                    }
                
                event = Event(
                    type=event_type,
                    timestamp=event_time,
                    data=data,
                    device_id=device.id,
                    pipeline_id=pipeline.id,
                    organization_id=device.organization_id,
                    created_at=datetime.utcnow(),
                    updated_at=datetime.utcnow(),
                )
                session.add(event)
                events.append(event)
                
                # Commit a cada 100 eventos para não sobrecarregar a memória
                if len(events) % 100 == 0:
                    await session.commit()
        
        await session.commit()
        print(f"Criados {len(events)} eventos de exemplo")
        return events


async def main():
    """Função principal para criar todos os dados iniciais."""
    print("Iniciando criação de dados iniciais...")
    
    # Inicializar banco de dados
    await init_db()
    
    # Criar dados em ordem para manter a integridade referencial
    orgs = await create_organizations()
    await create_users(orgs)
    devices = await create_devices(orgs)
    pipelines = await create_pipelines(orgs)
    await create_events(devices, pipelines)
    
    print("Dados iniciais criados com sucesso!")


if __name__ == "__main__":
    asyncio.run(main())