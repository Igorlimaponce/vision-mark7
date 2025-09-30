import { useState, useCallback } from 'react';
import { createEvent, updateEventStatus } from '../services/events';
import type { Event } from '../types/events';

/**
 * Hook para operações CRUD de eventos
 */
export const useEventCrud = () => {
  // Estados locais
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  /**
   * Criar um novo evento
   * @param eventData Dados do evento a ser criado
   */
  const addEvent = useCallback(async (eventData: Omit<Event, 'id'>): Promise<Event | null> => {
    setIsLoading(true);
    setError(null);
    
    try {
      const newEvent = await createEvent(eventData);
      return newEvent;
    } catch (err) {
      console.error('Erro ao criar evento:', err);
      setError(err instanceof Error ? err.message : 'Erro desconhecido ao criar evento');
      return null;
    } finally {
      setIsLoading(false);
    }
  }, []);
  
  /**
   * Atualizar o status de um evento
   * @param eventId ID do evento a ser atualizado
   * @param status Novo status
   */
  const updateStatus = useCallback(async (eventId: string, status: string): Promise<Event | null> => {
    setIsLoading(true);
    setError(null);
    
    try {
      const updatedEvent = await updateEventStatus(eventId, status);
      return updatedEvent;
    } catch (err) {
      console.error(`Erro ao atualizar status do evento ${eventId}:`, err);
      setError(err instanceof Error ? err.message : `Erro ao atualizar status do evento ${eventId}`);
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
    createEvent: addEvent,
    updateStatus
  };
};

export default useEventCrud;