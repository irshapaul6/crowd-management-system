import { createContext, useContext, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { API_MODE } from '../lib/config';
import { clearAuthToken, loginWithApi, setAuthToken } from '../lib/api';

type User = { name: string; email: string };
type AuthContextValue = {
  user: User | null;
  isAuthenticated: boolean;
  login: (id: string, password: string) => Promise<void>;
  logout: () => void;
};

const USER_KEY = 'crowd_preview_user';

// Temporary staging allowlist. The backend must remain the source of truth for production auth.
const STAGING_ACCOUNTS: Record<string, string> = {
  'test@test.com': '1234567890',
  'dummy@example.com': '1234567890',
};
const AuthContext = createContext<AuthContextValue | null>(null);

function readSession(): User | null {
  try {
    if (API_MODE) return null; // API JWTs are memory-only; a refresh requires signing in again.
    const raw = sessionStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) as User : null;
  } catch {
    return null;
  }
}

/** Demo mode is a local preview gate. API mode exchanges credentials for a JWT. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(readSession);

  const login = async (id: string, password: string) => {
    if (!id.trim() || !password) throw new Error('Enter your login ID and password to continue.');

    const normalizedId = id.trim().toLowerCase();
    if (!Object.prototype.hasOwnProperty.call(STAGING_ACCOUNTS, normalizedId) || STAGING_ACCOUNTS[normalizedId] !== password) {
      throw new Error('Invalid email or password. Use one of the approved staging accounts.');
    }

    let nextUser: User;
    if (API_MODE) {
      const result = await loginWithApi(normalizedId, password);
      setAuthToken(result.token);
      nextUser = {
        name: result.userName || normalizedId.split('@')[0],
        email: result.email || normalizedId,
      };
    } else {
      nextUser = { name: normalizedId.split('@')[0], email: normalizedId };
    }

    sessionStorage.setItem(USER_KEY, JSON.stringify(nextUser));
    setUser(nextUser);
  };

  const logout = () => {
    clearAuthToken();
    sessionStorage.removeItem(USER_KEY);
    setUser(null);
  };

  const value = useMemo(() => ({ user, isAuthenticated: !!user, login, logout }), [user]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
