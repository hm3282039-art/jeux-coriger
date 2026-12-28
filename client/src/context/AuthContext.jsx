import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { api, getToken, setToken } from '../api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [balanceCents, setBalanceCents] = useState(0);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    if (!getToken()) {
      setUser(null);
      setBalanceCents(0);
      setLoading(false);
      return;
    }
    try {
      const data = await api('/auth/me');
      setUser(data.user);
      setBalanceCents(data.balanceCents ?? 0);
    } catch {
      setToken(null);
      setUser(null);
      setBalanceCents(0);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const login = async (username, password) => {
    const data = await api('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
    setToken(data.token);
    setUser(data.user);
    setBalanceCents(data.user.balanceCents ?? 0);
    return data.user;
  };

  const register = async (username, password) => {
    const data = await api('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
    setToken(data.token);
    setUser(data.user);
    setBalanceCents(data.user.balanceCents ?? 0);
    return data.user;
  };

  const logout = () => {
    setToken(null);
    setUser(null);
    setBalanceCents(0);
  };

  return (
    <AuthContext.Provider value={{ user, balanceCents, setBalanceCents, loading, login, register, logout, refresh }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
