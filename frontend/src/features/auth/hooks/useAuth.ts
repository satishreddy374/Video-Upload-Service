import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { authService } from '../services/authService';
import { useAppDispatch, useAppSelector } from '../../../hooks/useAppDispatch';
import { setCredentials, clearAuth } from '../../../store/authSlice';
import toast from 'react-hot-toast';
import type { AxiosError } from 'axios';
import type { ApiResponse } from '../../../types';

export function useAuth() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { user, isAuthenticated, isLoading } = useAppSelector((s) => s.auth);

  const login = useCallback(
    async (email: string, password: string) => {
      try {
        const tokens = await authService.login({ email, password });
        dispatch(setCredentials({ user: tokens.user, accessToken: tokens.accessToken }));
        navigate('/dashboard');
        toast.success(`Welcome back, ${tokens.user.firstName}!`);
      } catch (err) {
        const error = err as AxiosError<ApiResponse>;
        const message = error.response?.data?.message ?? 'Login failed';
        toast.error(message);
        throw err;
      }
    },
    [dispatch, navigate],
  );

  const register = useCallback(
    async (email: string, password: string, firstName: string, lastName: string) => {
      try {
        const tokens = await authService.register({ email, password, firstName, lastName });
        dispatch(setCredentials({ user: tokens.user, accessToken: tokens.accessToken }));
        navigate('/dashboard');
        toast.success('Account created successfully!');
      } catch (err) {
        const error = err as AxiosError<ApiResponse>;
        const message = error.response?.data?.message ?? 'Registration failed';
        toast.error(message);
        throw err;
      }
    },
    [dispatch, navigate],
  );

  const logout = useCallback(async () => {
    try {
      await authService.logout();
    } finally {
      dispatch(clearAuth());
      navigate('/login');
      toast.success('Logged out successfully');
    }
  }, [dispatch, navigate]);

  return { user, isAuthenticated, isLoading, login, register, logout };
}
