import api from './api';
import type { Event, EventFilters, EventStats } from '../types/events';

// Obter lista de eventos com filtros
export const getEvents = async (
  filters?: EventFilters
): Promise<{ events: Event[]; total: number }> => {
  const response = await api.get('/events/', { params: filters });
  return response.data;
};

// Obter um evento específico por ID
export const getEventById = async (eventId: string): Promise<Event> => {
  const response = await api.get(`/events/${eventId}`);
  return response.data;
};

// Obter últimos eventos de um dispositivo
export const getLatestDeviceEvents = async (
  deviceId: string,
  limit: number = 10
): Promise<Event[]> => {
  const response = await api.get(`/events/device/${deviceId}/latest`, {
    params: { limit }
  });
  return response.data;
};

// Obter estatísticas de eventos para o dashboard
export const getEventStats = async (
  timeRange: string = 'day',
  filters?: Partial<EventFilters>
): Promise<EventStats> => {
  const response = await api.get('/events/stats/count', {
    params: {
      time_range: timeRange,
      ...filters
    }
  });
  return response.data;
};

// Criar um novo evento (geralmente usado pelo backend/AI Service)
export const createEvent = async (eventData: Omit<Event, 'id'>): Promise<Event> => {
  const response = await api.post('/events/', eventData);
  return response.data;
};

// Atualizar status de um evento
export const updateEventStatus = async (eventId: string, status: string): Promise<Event> => {
  const response = await api.put(`/events/${eventId}/status`, { status });
  return response.data;
};