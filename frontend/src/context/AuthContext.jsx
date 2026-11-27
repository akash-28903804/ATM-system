import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import api from '../services/api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [atmSession, setAtmSession] = useState(null);
  const [ready, setReady] = useState(false);

  async function refreshAuth() {
    const { data } = await api.get('/auth/me');
    setUser(data.user);
    setAtmSession(data.atmSession);
    return data;
  }

  useEffect(() => {
    let active = true;
    api.get('/auth/me')
      .then(({ data }) => {
        if (active) {
          setUser(data.user);
          setAtmSession(data.atmSession);
        }
      })
      .catch(() => {
        if (active) {
          setUser(null);
          setAtmSession(null);
        }
      })
      .finally(() => {
        if (active) setReady(true);
      });

    const onExpired = () => {
      setUser(null);
      setAtmSession(null);
    };
    const onAtmSessionEnded = () => setAtmSession(null);
    window.addEventListener('atm:app-auth-expired', onExpired);
    window.addEventListener('atm:session-ended', onAtmSessionEnded);
    return () => {
      active = false;
      window.removeEventListener('atm:app-auth-expired', onExpired);
      window.removeEventListener('atm:session-ended', onAtmSessionEnded);
    };
  }, []);

  async function signIn(credentials) {
    const { data } = await api.post('/auth/login', credentials);
    setUser(data.user);
    setAtmSession(null);
    return data.user;
  }

  async function signOut() {
    let logoutError = null;
    try {
      await api.post('/auth/logout');
    } catch (error) {
      logoutError = error;
    } finally {
      setUser(null);
      setAtmSession(null);
    }
    return logoutError;
  }

  const value = useMemo(() => ({
    user,
    atmSession,
    ready,
    signIn,
    signOut,
    refreshAuth,
    setAtmSession
  }), [user, atmSession, ready]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider.');
  return context;
}
