// src/context/AuthContext.jsx
import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { authAPI, setAuthToken, clearAuthToken } from '@/services/api';
import { signInWithPopup, GoogleAuthProvider, getAuth } from 'firebase/auth';
import { app } from '@/firebase';

const Ctx = createContext(null);

export function AuthProvider({ children }) {
  const [user,    setUser]    = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('fh_token');
    if (token) {
      setAuthToken(token);
      authAPI.me()
        .then(u => setUser(u))
        .catch(() => { localStorage.removeItem('fh_token'); localStorage.removeItem('fh_refresh'); clearAuthToken(); })
        .finally(() => setLoading(false));
    } else { setLoading(false); }
  }, []);

  const _save = useCallback(async ({ user, accessToken, refreshToken }) => {
    localStorage.setItem('fh_token',   accessToken);
    localStorage.setItem('fh_refresh', refreshToken);
    setAuthToken(accessToken);
    setUser(user);
  }, []);

  const _clear = useCallback(() => {
    localStorage.removeItem('fh_token');
    localStorage.removeItem('fh_refresh');
    clearAuthToken();
    setUser(null);
  }, []);

  const register = useCallback(async (payload) => {
    const data = await authAPI.register(payload);
    await _save(data);
    return data.user;
  }, [_save]);

  const login = useCallback(async (email, password) => {
    const data = await authAPI.login(email, password);
    await _save(data);
    return data.user;
  }, [_save]);

  const loginWithGoogle = useCallback(async () => {
    const auth = getAuth(app);
    const provider = new GoogleAuthProvider();
    const result = await signInWithPopup(auth, provider);
    const idToken = await result.user.getIdToken();
    const data = await authAPI.firebaseLogin(idToken);
    await _save(data);
    return data.user;
  }, [_save]);

  const logout = useCallback(async () => {
    try { await authAPI.logout(localStorage.getItem('fh_refresh')); } catch {}
    _clear();
  }, [_clear]);

  const updateUser = useCallback((patch) => setUser(p => ({ ...p, ...patch })), []);

  return (
    <Ctx.Provider value={{
      user, loading, register, login, loginWithGoogle, logout, updateUser,
      isLoggedIn: !!user,
      isWorker:   user?.role === 'worker',
      isClient:   user?.role === 'client',
      isAdmin:    user?.role === 'admin',
      isVerified: user?.is_id_verified ?? false,
    }}>
      {children}
    </Ctx.Provider>
  );
}

export const useAuth = () => useContext(Ctx);
