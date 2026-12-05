import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, onUnauthorized, tokenStore } from '../lib/api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(Boolean(tokenStore.get()));
  const [sessionError, setSessionError] = useState('');
  const [expired, setExpired] = useState(false);

  // Falha de rede ou servidor acordando não apaga o token: só a recusa da API (401) encerra a sessão
  const restore = useCallback(async () => {
    const token = tokenStore.get();
    if (!token) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setSessionError('');
    try {
      const me = await api('/api/auth/me');
      if (tokenStore.get() === token) setUser(me);
    } catch (err) {
      if (tokenStore.get() === token) setSessionError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(
    () =>
      onUnauthorized(() => {
        setUser(null);
        setSessionError('');
        setExpired(true);
      }),
    [],
  );

  useEffect(() => {
    restore();
  }, [restore]);

  const login = useCallback(async (email, password) => {
    const session = await api('/api/auth/login', { method: 'POST', body: { email, password }, anonymous: true });
    tokenStore.set(session.token);
    setUser(session.user);
    setSessionError('');
    setExpired(false);
  }, []);

  const logout = useCallback(() => {
    tokenStore.clear();
    setUser(null);
    setSessionError('');
    setExpired(false);
  }, []);

  const value = useMemo(
    () => ({
      user,
      loading,
      sessionError,
      expired,
      canManage: user?.role === 'ADMIN' || user?.role === 'MANAGER',
      login,
      logout,
      restore,
    }),
    [user, loading, sessionError, expired, login, logout, restore],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
