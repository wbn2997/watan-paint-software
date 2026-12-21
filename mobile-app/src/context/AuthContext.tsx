import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

import { loginRequest, meRequest } from '../api/authApi';
import { ApiError } from '../api/errors';
import { strings } from '../constants/strings';
import { clearSession, loadSession, saveSession } from '../services/authStorage';
import type { AuthUser } from '../types';

type AuthContextValue = {
  user: AuthUser | null;
  token: string | null;
  isReady: boolean;
  login: (identifier: string, password: string, rememberMe?: boolean) => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isReady, setIsReady] = useState(false);

  const logout = useCallback(async () => {
    setUser(null);
    setToken(null);
    await clearSession();
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!token) {
      return;
    }
    const profile = await meRequest(token);
    setUser(profile);
    await saveSession(token, profile);
  }, [token]);

  useEffect(() => {
    let cancelled = false;

    const restore = async () => {
      try {
        const session = await loadSession();
        if (!session || cancelled) {
          return;
        }
        const profile = await meRequest(session.token);
        if (cancelled) {
          return;
        }
        if (profile.role !== 'customer' || profile.status !== 'approved') {
          await clearSession();
          return;
        }
        setToken(session.token);
        setUser(profile);
      } catch {
        await clearSession();
      } finally {
        if (!cancelled) {
          setIsReady(true);
        }
      }
    };

    restore();
    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(async (identifier: string, password: string, rememberMe = true) => {
    const response = await loginRequest(identifier.trim(), password);
    if (response.user.role !== 'customer') {
      throw new ApiError(strings.customerAppOnly, 403);
    }
    setToken(response.access_token);
    setUser(response.user);
    if (rememberMe) {
      await saveSession(response.access_token, response.user);
    } else {
      await clearSession();
    }
  }, []);

  const value = useMemo(
    () => ({
      user,
      token,
      isReady,
      login,
      logout,
      refreshProfile,
    }),
    [user, token, isReady, login, logout, refreshProfile],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
}
