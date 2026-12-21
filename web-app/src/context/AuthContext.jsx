import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { loginRequest, logoutRequest, meRequest } from '../api/auth.js';
import { ApiError } from '../api/client.js';
import { isPortalRole } from '../auth/permissions.js';

const TOKEN_KEY = 'watan.web.token';
const USER_KEY = 'watan.web.user';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [ready, setReady] = useState(false);

  const logout = useCallback(() => {
    const activeToken = localStorage.getItem(TOKEN_KEY);
    if (activeToken) {
      logoutRequest(activeToken).catch(() => {});
    }
    setUser(null);
    setToken(null);
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  }, []);

  useEffect(() => {
    const restore = async () => {
      const storedToken = localStorage.getItem(TOKEN_KEY);
      if (!storedToken) {
        setReady(true);
        return;
      }
      try {
        const profile = await meRequest(storedToken);
        if (!isPortalRole(profile.role)) {
          logout();
        } else {
          setToken(storedToken);
          setUser(profile);
          localStorage.setItem(USER_KEY, JSON.stringify(profile));
        }
      } catch {
        logout();
      } finally {
        setReady(true);
      }
    };
    restore();
  }, [logout]);

  const login = useCallback(async (identifier, password) => {
    const response = await loginRequest(identifier, password);
    if (!isPortalRole(response.user.role)) {
      throw new ApiError('This portal is for Admin, Accounts, and Sales staff accounts.', 403);
    }
    setToken(response.access_token);
    setUser(response.user);
    localStorage.setItem(TOKEN_KEY, response.access_token);
    localStorage.setItem(USER_KEY, JSON.stringify(response.user));
    return response.user;
  }, []);

  const value = useMemo(
    () => ({ user, token, ready, login, logout }),
    [user, token, ready, login, logout],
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
