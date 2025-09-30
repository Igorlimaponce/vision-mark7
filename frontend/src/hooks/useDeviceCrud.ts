import { useState, useCallback } from 'react';
import { 
  createDevice, 
  updateDevice, 
  deleteDevice, 
  updateDeviceStatus 
} from '../services/devices';
import type { Device, DeviceCreate, DeviceUpdate } from '../types';

/**
 * Hook para operações CRUD de dispositivos
 */
export const useDeviceCrud = () => {
  // Estados locais
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  /**
   * Criar um novo dispositivo
   * @param deviceData Dados do dispositivo a ser criado
   */
  const addDevice = useCallback(async (deviceData: Omit<Device, 'id'>): Promise<Device | null> => {
    setIsLoading(true);
    setError(null);
    
    try {
      const newDevice = await createDevice(deviceData as any);
      return newDevice;
    } catch (err) {
      console.error('Erro ao criar dispositivo:', err);
      setError(err instanceof Error ? err.message : 'Erro desconhecido ao criar dispositivo');
      return null;
    } finally {
      setIsLoading(false);
    }
  }, []);
  
  /**
   * Atualizar um dispositivo existente
   * @param deviceId ID do dispositivo a ser atualizado
   * @param deviceData Dados a serem atualizados
   */
  const editDevice = useCallback(async (
    deviceId: string, 
    deviceData: Partial<Device>
  ): Promise<Device | null> => {
    setIsLoading(true);
    setError(null);
    
    try {
      const updatedDevice = await updateDevice(deviceId, deviceData as any);
      return updatedDevice;
    } catch (err) {
      console.error(`Erro ao atualizar dispositivo ${deviceId}:`, err);
      setError(err instanceof Error ? err.message : `Erro ao atualizar dispositivo ${deviceId}`);
      return null;
    } finally {
      setIsLoading(false);
    }
  }, []);
  
  /**
   * Excluir um dispositivo
   * @param deviceId ID do dispositivo
   */
  const removeDevice = useCallback(async (deviceId: string): Promise<boolean> => {
    setIsLoading(true);
    setError(null);
    
    try {
      await deleteDevice(deviceId);
      return true;
    } catch (err) {
      console.error(`Erro ao excluir dispositivo ${deviceId}:`, err);
      setError(err instanceof Error ? err.message : `Erro ao excluir dispositivo ${deviceId}`);
      return false;
    } finally {
      setIsLoading(false);
    }
  }, []);
  
  /**
   * Atualizar o status de um dispositivo
   * @param deviceId ID do dispositivo
   * @param status Novo status
   */
  const updateStatus = useCallback(async (
    deviceId: string, 
    status: string
  ): Promise<Device | null> => {
    setIsLoading(true);
    setError(null);
    
    try {
      const updatedDevice = await updateDeviceStatus(deviceId, status);
      return updatedDevice;
    } catch (err) {
      console.error(`Erro ao atualizar status do dispositivo ${deviceId}:`, err);
      setError(err instanceof Error ? err.message : `Erro ao atualizar status do dispositivo ${deviceId}`);
      return null;
    } finally {
      setIsLoading(false);
    }
  }, []);
  
  return {
    // Estados
    isLoading,
    error,
    
    // Ações
    createDevice: addDevice,
    updateDevice: editDevice,
    deleteDevice: removeDevice,
    updateDeviceStatus: updateStatus
  };
};

export default useDeviceCrud;