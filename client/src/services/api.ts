import axios from 'axios';
import { clearAuthSession, getAccessToken, refreshAccessToken } from './auth';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000',
  timeout: 10000,
});

api.interceptors.request.use((config) => {
  const accessToken = getAccessToken();
  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`;
  }
  return config;
});

let refreshPromise: Promise<string | null> | null = null;

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const statusCode = error?.response?.status;
    const originalConfig = error?.config as { _retry?: boolean; url?: string; headers?: Record<string, string> };

    const isAuthEndpoint =
      originalConfig?.url?.includes('/auth/login') || originalConfig?.url?.includes('/auth/refresh');

    if (statusCode !== 401 || isAuthEndpoint || originalConfig?._retry) {
      return Promise.reject(error);
    }

    originalConfig._retry = true;

    if (!refreshPromise) {
      refreshPromise = refreshAccessToken().finally(() => {
        refreshPromise = null;
      });
    }

    const newAccessToken = await refreshPromise;
    if (!newAccessToken) {
      clearAuthSession();
      return Promise.reject(error);
    }

    originalConfig.headers = originalConfig.headers || {};
    originalConfig.headers.Authorization = `Bearer ${newAccessToken}`;
    return api(originalConfig);
  },
);

export default api;
