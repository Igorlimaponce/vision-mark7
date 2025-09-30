import { create } from 'zustand';
import type { Device } from '../types';

interface DevicesState {
  devices: Device[];
  totalDevices: number;
  selectedDevice: Device | null;
  isLoading: boolean;
  error: string | null;
  
  // Filtros
  filters: {
    status: string | null;
    query: string | null;
    limit: number;
    page: number;
  };
  
  // Ações
  setDevices: (devices: Device[]) => void;
  addDevice: (device: Device) => void;
  updateDevice: (deviceId: string, deviceData: Partial<Device>) => void;
  removeDevice: (deviceId: string) => void;
  selectDevice: (device: Device | null) => void;
  setTotalDevices: (total: number) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  
  // Filtros
  setStatusFilter: (status: string | null) => void;
  setSearchQuery: (query: string | null) => void;
  setPage: (page: number) => void;
  setLimit: (limit: number) => void;
  resetFilters: () => void;
}

const DEFAULT_FILTERS = {
  status: null,
  query: null,
  limit: 20,
  page: 1
};

export const useDevicesStore = create<DevicesState>((set) => ({
  devices: [],
  totalDevices: 0,
  selectedDevice: null,
  isLoading: false,
  error: null,
  filters: { ...DEFAULT_FILTERS },
  
  setDevices: (devices) => set({ devices }),
  
  addDevice: (device) => set((state) => ({
    devices: [...state.devices, device]
  })),
  
  updateDevice: (deviceId, deviceData) => set((state) => ({
    devices: state.devices.map(device => 
      device.id === deviceId ? { ...device, ...deviceData } : device
    ),
    selectedDevice: state.selectedDevice?.id === deviceId 
      ? { ...state.selectedDevice, ...deviceData }
      : state.selectedDevice
  })),
  
  removeDevice: (deviceId) => set((state) => ({
    devices: state.devices.filter(device => device.id !== deviceId),
    selectedDevice: state.selectedDevice?.id === deviceId ? null : state.selectedDevice
  })),
  
  selectDevice: (device) => set({ selectedDevice: device }),
  
  setTotalDevices: (total) => set({ totalDevices: total }),
  
  setLoading: (loading) => set({ isLoading: loading }),
  
  setError: (error) => set({ error }),
  
  setStatusFilter: (status) => set((state) => ({
    filters: {
      ...state.filters,
      status,
      page: 1 // Resetar para primeira página ao mudar filtro
    }
  })),
  
  setSearchQuery: (query) => set((state) => ({
    filters: {
      ...state.filters,
      query,
      page: 1 // Resetar para primeira página ao mudar filtro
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
      limit,
      page: 1 // Resetar para primeira página ao mudar limit
    }
  })),
  
  resetFilters: () => set({
    filters: { ...DEFAULT_FILTERS }
  })
}));