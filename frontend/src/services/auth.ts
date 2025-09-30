import api from './api';

// Login usando formulário (username/password)
export const login = async (
  email: string,
  password: string
): Promise<{ access_token: string }> => {
  const formData = new URLSearchParams();
  formData.append('username', email);
  formData.append('password', password);

  const response = await api.post('/auth/login', formData, {
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  });
  return response.data;
};

// Login usando JSON
export const loginJson = async (
  email: string,
  password: string
): Promise<{ access_token: string }> => {
  const response = await api.post('/auth/login/json', {
    email,
    password,
  });
  return response.data;
};

// Obter informações do usuário atual
export const getMe = async () => {
  const response = await api.get('/auth/me');
  return response.data;
};

// Redefinir senha
export const resetPassword = async (
  oldPassword: string,
  newPassword: string
): Promise<void> => {
  await api.post('/auth/reset-password', {
    old_password: oldPassword,
    new_password: newPassword,
  });
};

// Logout (remove token no frontend)
export const logout = (): void => {
  localStorage.removeItem('accessToken');
  // O backend não precisa de chamada para logout, já que usamos JWT
};