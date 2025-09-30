// Tipos para o módulo de usuário e autenticação

import type { BaseModel } from './common';

export interface User extends BaseModel {
  email: string;
  full_name: string;
  organization_id: string;
  role: 'admin' | 'operator' | 'viewer';
  is_active: boolean;
  is_superuser: boolean;
  last_login?: Date | string;
}

export interface UserCreate {
  email: string;
  password: string;
  full_name: string;
  organization_id: string;
  role: 'admin' | 'operator' | 'viewer';
  is_active?: boolean;
  is_superuser?: boolean;
}

export interface UserUpdate {
  email?: string;
  full_name?: string;
  organization_id?: string;
  role?: 'admin' | 'operator' | 'viewer';
  is_active?: boolean;
  is_superuser?: boolean;
}

export interface UserFilters {
  organization_id?: string;
  role?: string;
  is_active?: boolean;
  query?: string;
  limit?: number;
  offset?: number;
}

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
  expires_in?: number;
}

export interface PasswordChange {
  old_password: string;
  new_password: string;
}