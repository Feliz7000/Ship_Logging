import axios from 'axios';

export interface OfficerProfile {
  id: string;
  name?: string;
  rank?: string;
  role: string;
}

interface LoginResponse {
  access_token: string;
  token_type: string;
  access_expires_at: string;
  refresh_token: string;
  refresh_expires_at: string;
  officer_profile: OfficerProfile;
}

interface RefreshResponse {
  access_token: string;
  token_type: string;
  access_expires_at: string;
}

const ACCESS_TOKEN_KEY = 'sentinelx_access_token';
const ACCESS_EXPIRES_AT_KEY = 'sentinelx_access_expires_at';
const REFRESH_TOKEN_KEY = 'sentinelx_refresh_token';
const OFFICER_PROFILE_KEY = 'sentinelx_officer_profile';

const BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';

const authHttp = axios.create({
  baseURL: BASE_URL,
  timeout: 10000,
});

const getParsedDate = (value: string | null): number | null => {
  if (!value) return null;
  const time = Date.parse(value);
  return Number.isNaN(time) ? null : time;
};

export const getAccessToken = (): string | null => localStorage.getItem(ACCESS_TOKEN_KEY);
export const getRefreshToken = (): string | null => localStorage.getItem(REFRESH_TOKEN_KEY);

export const getOfficerProfile = (): OfficerProfile | null => {
  const raw = localStorage.getItem(OFFICER_PROFILE_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as OfficerProfile;
  } catch {
    return null;
  }
};

export const isPrivilegedRole = (role?: string): boolean => role === 'admin' || role === 'supervisor';

export const clearAuthSession = (): void => {
  localStorage.removeItem(ACCESS_TOKEN_KEY);
  localStorage.removeItem(ACCESS_EXPIRES_AT_KEY);
  localStorage.removeItem(REFRESH_TOKEN_KEY);
  localStorage.removeItem(OFFICER_PROFILE_KEY);
};

const storeSession = (payload: LoginResponse): void => {
  localStorage.setItem(ACCESS_TOKEN_KEY, payload.access_token);
  localStorage.setItem(ACCESS_EXPIRES_AT_KEY, payload.access_expires_at);
  localStorage.setItem(REFRESH_TOKEN_KEY, payload.refresh_token);
  localStorage.setItem(OFFICER_PROFILE_KEY, JSON.stringify(payload.officer_profile));
};

const updateAccessToken = (payload: RefreshResponse): void => {
  localStorage.setItem(ACCESS_TOKEN_KEY, payload.access_token);
  localStorage.setItem(ACCESS_EXPIRES_AT_KEY, payload.access_expires_at);
};

export const loginWithPin = async (officer_id: string, pin: string): Promise<OfficerProfile> => {
  const response = await authHttp.post<LoginResponse>('/auth/login', { officer_id, pin });
  storeSession(response.data);
  return response.data.officer_profile;
};

export const refreshAccessToken = async (): Promise<string | null> => {
  const refreshToken = getRefreshToken();
  if (!refreshToken) return null;

  try {
    const response = await authHttp.post<RefreshResponse>('/auth/refresh', {
      refresh_token: refreshToken,
    });
    updateAccessToken(response.data);
    return response.data.access_token;
  } catch {
    clearAuthSession();
    return null;
  }
};

export const ensureAdminSession = async (): Promise<boolean> => {
  const profile = getOfficerProfile();
  if (!profile || !isPrivilegedRole(profile.role)) {
    clearAuthSession();
    return false;
  }

  const accessToken = getAccessToken();
  const accessExpiresAt = getParsedDate(localStorage.getItem(ACCESS_EXPIRES_AT_KEY));
  const now = Date.now();

  if (accessToken && accessExpiresAt && now < accessExpiresAt - 10_000) {
    return true;
  }

  const refreshedToken = await refreshAccessToken();
  return Boolean(refreshedToken);
};

export const logoutSession = async (): Promise<void> => {
  const refreshToken = getRefreshToken();
  const accessToken = getAccessToken();

  try {
    if (accessToken) {
      await authHttp.post(
        '/auth/logout',
        { refresh_token: refreshToken },
        {
          headers: { Authorization: `Bearer ${accessToken}` },
        },
      );
    }
  } catch {
    // ignore logout API failures and clear local session regardless
  } finally {
    clearAuthSession();
  }
};
