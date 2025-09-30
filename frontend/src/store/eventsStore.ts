import { create } from 'zustand';
import type { Event } from '../types/events';

interface EventsState {
  events: Event[];
  totalEvents: number;
  isLoading: boolean;
  error: string | null;
  
  // Filtros ativos
  filters: {
    startDate: Date | null;
    endDate: Date | null;
    deviceIds: string[];
    pipelineIds: string[];
    severity: ('info' | 'warning' | 'error' | 'critical')[];
    eventTypes: string[];
    limit: number;
    page: number;
  };
  
  // Métodos para atualizar o estado
  setEvents: (events: Event[]) => void;
  addEvents: (events: Event[]) => void;
  updateEvent: (eventId: string, eventData: Partial<Event>) => void;
  setTotalEvents: (total: number) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  
  // Métodos para atualizar filtros
  setDateRange: (startDate: Date | null, endDate: Date | null) => void;
  setDeviceFilter: (deviceIds: string[]) => void;
  setPipelineFilter: (pipelineIds: string[]) => void;
  setSeverityFilter: (severity: ('info' | 'warning' | 'error' | 'critical')[]) => void;
  setEventTypesFilter: (eventTypes: string[]) => void;
  setPage: (page: number) => void;
  setLimit: (limit: number) => void;
  resetFilters: () => void;
}

const DEFAULT_FILTERS = {
  startDate: null,
  endDate: null,
  deviceIds: [] as string[],
  pipelineIds: [] as string[],
  severity: ['info', 'warning', 'error', 'critical'] as ('info' | 'warning' | 'error' | 'critical')[],
  eventTypes: [] as string[],
  limit: 20,
  page: 1
};

export const useEventsStore = create<EventsState>((set) => ({
  events: [],
  totalEvents: 0,
  isLoading: false,
  error: null,
  filters: { ...DEFAULT_FILTERS },
  
  setEvents: (events) => set({ events }),
  
  addEvents: (newEvents) => set((state) => {
    // Evitar duplicatas com base no ID do evento
    const eventIds = new Set(state.events.map(e => e.id));
    const uniqueNewEvents = newEvents.filter(e => !eventIds.has(e.id));
    
    return {
      events: [...state.events, ...uniqueNewEvents]
    };
  }),
  
  updateEvent: (eventId, eventData) => set((state) => ({
    events: state.events.map(event => 
      event.id === eventId ? { ...event, ...eventData } : event
    )
  })),
  
  setTotalEvents: (total) => set({ totalEvents: total }),
  
  setLoading: (loading) => set({ isLoading: loading }),
  
  setError: (error) => set({ error }),
  
  setDateRange: (startDate, endDate) => set((state) => ({
    filters: {
      ...state.filters,
      startDate,
      endDate
    }
  })),
  
  setDeviceFilter: (deviceIds) => set((state) => ({
    filters: {
      ...state.filters,
      deviceIds
    }
  })),
  
  setPipelineFilter: (pipelineIds) => set((state) => ({
    filters: {
      ...state.filters,
      pipelineIds
    }
  })),
  
  setSeverityFilter: (severity) => set((state) => ({
    filters: {
      ...state.filters,
      severity
    }
  })),
  
  setEventTypesFilter: (eventTypes) => set((state) => ({
    filters: {
      ...state.filters,
      eventTypes
    }
  })),
  
  setPage: (page) => set((state) => ({
    filters: {
      ...state.filters,
      page
    }
  })),
  
  setLimit: (limit) => set((state) => ({
    filters: {
      ...state.filters,
      limit
    }
  })),
  
  resetFilters: () => set(() => ({
    filters: { ...DEFAULT_FILTERS }
  }))
}));