// Tipos para o módulo de dispositivos

import type { BaseModel } from './common';

export interface Device extends BaseModel {
  name: string;
  description?: string;
  serial_number: string;
  organization_id: string;
  model: string;
  firmware_version?: string;
  hardware_version?: string;
  is_online: boolean;
  last_connection?: Date | string;
  ip_address?: string;
  mac_address?: string;
  location?: {
    latitude?: number;
    longitude?: number;
    address?: string;
  };
  metadata?: Record<string, any>;
  status: 'active' | 'inactive' | 'maintenance' | 'offline';
  connected_cameras?: Camera[];
}

export interface Camera {
  id: string;
  name: string;
  description?: string;
  type: 'ip' | 'usb' | 'rtsp' | 'other';
  url?: string;
  resolution?: string;
  fps?: number;
  status: 'active' | 'inactive' | 'error';
  metadata?: Record<string, any>;
}

export interface DeviceCreate {
  name: string;
  description?: string;
  serial_number: string;
  organization_id: string;
  model: string;
  firmware_version?: string;
  hardware_version?: string;
  ip_address?: string;
  mac_address?: string;
  location?: {
    latitude?: number;
    longitude?: number;
    address?: string;
  };
  metadata?: Record<string, any>;
  connected_cameras?: Omit<Camera, 'id'>[];
}

export interface DeviceUpdate {
  name?: string;
  description?: string;
  model?: string;
  firmware_version?: string;
  hardware_version?: string;
  is_online?: boolean;
  ip_address?: string;
  mac_address?: string;
  location?: {
    latitude?: number;
    longitude?: number;
    address?: string;
  };
  metadata?: Record<string, any>;
  status?: 'active' | 'inactive' | 'maintenance' | 'offline';
}

export interface DeviceFilters {
  organization_id?: string;
  status?: string;
  query?: string;
  is_online?: boolean;
  limit?: number;
  offset?: number;
}

export interface DeviceStats {
  total_devices: number;
  online_devices: number;
  offline_devices: number;
  maintenance_devices: number;
  devices_by_model: Record<string, number>;
  alerts_by_device: Record<string, number>;
}