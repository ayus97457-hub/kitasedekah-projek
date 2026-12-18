import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  authApi,
  clearAuthSession,
  getAuthToken,
  getStoredUser,
  setAuthSession,
} from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(() => getStoredUser());

  useEffect(() => {
    const token = getAuthToken();
    if (!token) return;

    let cancelled = false;
    authApi
      .me()
      .then((res) => {
        if (!cancelled && res.data) {
          setCurrentUser(res.data);
          setAuthSession(token, res.data);
        }
      })
      .catch(() => {
        if (!cancelled) {
          clearAuthSession();
          setCurrentUser(null);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  /**
   * Login pengurus melalui REST API POST /api/v1/auth/login.
   */
  const login = async (email, password) => {
    try {
      const res = await authApi.login(email, password);
      const { token, user } = res.data;
      setAuthSession(token, user);
      setCurrentUser(user);
      return { ok: true, user };
    } catch (error) {
      return {
        ok: false,
        message: error.message || 'Email atau kata sandi salah.',
      };
    }
  };

  const logout = () => {
    clearAuthSession();
    setCurrentUser(null);
  };

  /** Helper: cek apakah role user sesuai */
  const hasRole = (role) => currentUser?.role === role;

  const value = { currentUser, setCurrentUser, login, logout, hasRole };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

/** Hook shortcut */
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth harus digunakan di dalam AuthProvider');
  return ctx;
}
