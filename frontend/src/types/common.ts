// Tipos comuns utilizados em vários módulos da aplicação

export interface BaseModel {
  id: string;
  created_at: Date | string;
  updated_at: Date | string;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  pages: number;
}