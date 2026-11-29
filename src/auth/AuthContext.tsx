import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { useNavigate } from 'react-router-dom';
import { registerUnauthorizedHandler, setAuthToken } from '../api/client';
import { api } from '../api/endpoints';
import { Role, User } from '../types/ticket';

export function getDefaultRouteForRole(role: Role): string {
  switch (role) {
    case 'admin':
      return '/tickets';
    case 'agent':
      return '/review';
    case 'user':
    default:
      return '/submit';
  }
}

interface AuthContextValue {
  user: User | null;
  isAuthenticated: boolean;
  authNotice: string | null;
  setAuthNotice: (message: string | null) => void;
  login: (email: string, password: string) => Promise<User>;
  logout: (notice?: string) => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const navigate = useNavigate();

  const handleUnauthorized = useCallback(
    (message: string) => {
      setAuthToken(null);
      setUser(null);
      setAuthNotice(message);
      navigate('/login', { replace: true });
    },
    [navigate]
  );

  useEffect(() => {
    registerUnauthorizedHandler(handleUnauthorized);
    return () => {
      registerUnauthorizedHandler(null);
    };
  }, [handleUnauthorized]);

  const login = useCallback(async (email: string, password: string): Promise<User> => {
    const tokenResponse = await api.login(email, password);
    setAuthToken(tokenResponse.access_token);
    try {
      const currentUser = await api.me();
      setUser(currentUser);
      setAuthNotice(null);
      return currentUser;
    } catch (err) {
      setAuthToken(null);
      setUser(null);
      throw err;
    }
  }, []);

  const logout = useCallback(
    (notice?: string) => {
      setAuthToken(null);
      setUser(null);
      setAuthNotice(notice ?? null);
      navigate('/login', { replace: true });
    },
    [navigate]
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      authNotice,
      setAuthNotice,
      login,
      logout,
    }),
    [user, authNotice, login, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
