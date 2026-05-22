import { createContext, useState, useEffect, useCallback } from 'react';
import api from '@/services/api';

export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchUser = useCallback(async () => {
    const token = localStorage.getItem('gtc_access_token');
    if (!token) {
      setLoading(false);
      return;
    }
    try {
      const res = await api.get('/auth/me');
      setUser(res.data);
    } catch {
      localStorage.removeItem('gtc_access_token');
      localStorage.removeItem('gtc_refresh_token');
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUser();
  }, [fetchUser]);

  const login = async (email, senha) => {
    const res = await api.post('/auth/login', { email, senha });
    const { access_token, refresh_token } = res.data;
    localStorage.setItem('gtc_access_token', access_token);
    localStorage.setItem('gtc_refresh_token', refresh_token);
    await fetchUser();
    return res.data;
  };

  const logout = () => {
    localStorage.removeItem('gtc_access_token');
    localStorage.removeItem('gtc_refresh_token');
    setUser(null);
    window.location.href = '/login';
  };

  const refreshUser = () => fetchUser();

  const hasPermission = (permission) => {
    if (!user) return false;
    if (user.role === 'MASTER' || user.role === 'ADMIN') return true;
    // Parse permissions from JWT (stored in user context)
    const token = localStorage.getItem('gtc_access_token');
    if (!token) return false;
    try {
      const payload = JSON.parse(atob(token.split('.')[1]));
      return payload.permissions?.includes(permission) || false;
    } catch {
      return false;
    }
  };

  return (
    <AuthContext.Provider
      value={{ user, loading, login, logout, refreshUser, hasPermission }}
    >
      {children}
    </AuthContext.Provider>
  );
}
