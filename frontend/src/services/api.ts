import axios from 'axios';
import { APP_CONFIG } from '../config/app';

// Configuração principal da API
const api = axios.create({
  baseURL: APP_CONFIG.api.baseUrl,
  timeout: APP_CONFIG.api.timeout,
  headers: {
    'Content-Type': 'application/json'
  }
});

// Interceptor para adicionar o token de autenticação em todas as requisições
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('accessToken');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Interceptor para tratamento de erros
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    
    // Tratar erro de autenticação - redirecionar para login
    if (status === 401) {
      localStorage.removeItem('accessToken');
      window.location.href = '/login';
      return Promise.reject(new Error('Sessão expirada. Por favor, faça login novamente.'));
    }
    
    // Outros tratamentos de erro podem ser adicionados aqui
    
    return Promise.reject(error);
  }
);

export default api;
