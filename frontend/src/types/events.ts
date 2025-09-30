// Tipos para o módulo de eventos

export interface Event {
  id: string;
  organization_id: string;
  device_id?: string;
  pipeline_id?: string;
  pipeline_execution_id?: string;
  event_type: string;
  severity: 'info' | 'warning' | 'error' | 'critical';
  timestamp: Date | string;
  data: Record<string, any>;
  metadata?: Record<string, any>;
  image_url?: string;
  video_url?: string;
  created_at: Date | string;
  updated_at?: Date | string;
}

export interface EventCreate {
  organization_id: string;
  device_id?: string;
  pipeline_id?: string;
  pipeline_execution_id?: string;
  event_type: string;
  severity: 'info' | 'warning' | 'error' | 'critical';
  timestamp: Date | string;
  data: Record<string, any>;
  metadata?: Record<string, any>;
  image_url?: string;
  video_url?: string;
}

export interface EventFilters {
  organization_id?: string;
  device_id?: string;
  pipeline_id?: string;
  event_type?: string;
  severity?: string;
  start_date?: Date | string;
  end_date?: Date | string;
  limit?: number;
  offset?: number;
  sort_by?: string;
  sort_direction?: 'asc' | 'desc';
}

export interface EventStats {
  total_events: number;
  events_by_severity: Record<string, number>;
  events_by_type: Record<string, number>;
  events_by_device: Record<string, number>;
  events_by_pipeline: Record<string, number>;
  events_by_time: {
    timestamp: string;
    count: number;
  }[];
}