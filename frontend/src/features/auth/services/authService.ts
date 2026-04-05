import { apiClient } from '../../../services/apiClient';
import type { ApiResponse, AuthTokens } from '../../../types';

interface RegisterDto {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
}

interface LoginDto {
  email: string;
  password: string;
}

export const authService = {
  async register(dto: RegisterDto): Promise<AuthTokens> {
    const { data } = await apiClient.post<ApiResponse<AuthTokens>>('/auth/register', dto);
    if (!data.data) throw new Error('Invalid response from server');
    return data.data;
  },

  async login(dto: LoginDto): Promise<AuthTokens> {
    const { data } = await apiClient.post<ApiResponse<AuthTokens>>('/auth/login', dto);
    if (!data.data) throw new Error('Invalid response from server');
    return data.data;
  },

  async logout(): Promise<void> {
    await apiClient.post('/auth/logout');
  },

  async getMe(): Promise<AuthTokens['user']> {
    const { data } = await apiClient.get<ApiResponse<AuthTokens['user']>>('/auth/me');
    if (!data.data) throw new Error('Invalid response from server');
    return data.data;
  },
};
