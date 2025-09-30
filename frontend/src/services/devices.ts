import api from './api';
import { Device } from '../types';

// Buscar todos os dispositivos
export const getDevices = async (
  filters?: {
    status?: string;
    query?: string;
    limit?: number;
    offset?: number;
  }
): Promise<{ devices: Device[]; total: number }> => {
  const response = await api.get('/devices/', { params: filters });
  return response.data;
};

// Buscar um dispositivo específico
export const getDeviceById = async (deviceId: string): Promise<Device> => {
  const response = await api.get(`/devices/${deviceId}`);
  return response.data;
};

// Criar um novo dispositivo
export const createDevice = async (deviceData: Omit<Device, 'id'>): Promise<Device> => {
  const response = await api.post('/devices/', deviceData);
  return response.data;
};

// Atualizar um dispositivo existente
export const updateDevice = async (deviceId: string, deviceData: Partial<Device>): Promise<Device> => {
  const response = await api.put(`/devices/${deviceId}`, deviceData);
  return response.data;
};

// Excluir um dispositivo
export const deleteDevice = async (deviceId: string): Promise<void> => {
  await api.delete(`/devices/${deviceId}`);
};

// Obter estatísticas de dispositivos
export const getDevicesStats = async (): Promise<any> => {
  const response = await api.get('/devices/stats/');
  return response.data;
};

// Atualizar status de um dispositivo
export const updateDeviceStatus = async (deviceId: string, status: string): Promise<Device> => {
  const response = await api.put(`/devices/${deviceId}/status`, { status });
  return response.data;
};