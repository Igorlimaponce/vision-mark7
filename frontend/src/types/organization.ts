// Tipos para o módulo de organizações

import type { BaseModel } from './common';
import type { User } from './user';

export interface Organization extends BaseModel {
  name: string;
  description?: string;
  logo_url?: string;
  subscription_plan: 'free' | 'basic' | 'professional' | 'enterprise';
  subscription_status: 'active' | 'inactive' | 'trial';
  trial_ends_at?: Date | string;
  is_active: boolean;
  settings?: OrganizationSettings;
  metadata?: Record<string, any>;
}

export interface OrganizationSettings {
  max_devices?: number;
  max_users?: number;
  max_pipelines?: number;
  max_storage_gb?: number;
  allowed_features?: string[];
  notification_emails?: string[];
  branding?: {
    primary_color?: string;
    logo_url?: string;
    favicon_url?: string;
  };
  default_language?: string;
  timezone?: string;
  retention_days?: number;
}

export interface OrganizationCreate {
  name: string;
  description?: string;
  logo_url?: string;
  subscription_plan: 'free' | 'basic' | 'professional' | 'enterprise';
  settings?: OrganizationSettings;
  metadata?: Record<string, any>;
}

export interface OrganizationUpdate {
  name?: string;
  description?: string;
  logo_url?: string;
  subscription_plan?: 'free' | 'basic' | 'professional' | 'enterprise';
  subscription_status?: 'active' | 'inactive' | 'trial';
  trial_ends_at?: Date | string;
  is_active?: boolean;
  settings?: Partial<OrganizationSettings>;
  metadata?: Record<string, any>;
}

export interface OrganizationFilters {
  subscription_plan?: string;
  subscription_status?: string;
  is_active?: boolean;
  query?: string;
  limit?: number;
  offset?: number;
}

export interface OrganizationStats {
  total_organizations: number;
  active_organizations: number;
  organizations_by_plan: Record<string, number>;
  average_users_per_org: number;
  average_devices_per_org: number;
  total_revenue?: number;
}

export interface OrganizationWithUsers extends Organization {
  users: User[];
}