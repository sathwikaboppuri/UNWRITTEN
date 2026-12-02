import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest } from '../lib/api';
import type { AuthUser, SystemStatus } from '../types';

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  systemStatus: SystemStatus | null;
  localHeuristicOptIn: boolean;
  setLocalHeuristicOptIn: (val: boolean) => void;
  refreshUser: () => Promise<void>;
  refreshSystemStatus: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  signup: (email: string, password: string, displayName: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [systemStatus, setSystemStatus] = useState<SystemStatus | null>(null);
  const [localHeuristicOptIn, setLocalHeuristicOptInState] = useState<boolean>(() => {
    return localStorage.getItem('unwritten_local_heuristic_opt_in') === 'true';
  });

  const setLocalHeuristicOptIn = useCallback((val: boolean) => {
    setLocalHeuristicOptInState(val);
    localStorage.setItem('unwritten_local_heuristic_opt_in', val ? 'true' : 'false');
  }, []);

  const refreshSystemStatus = useCallback(async () => {
    try {
      const status = await apiRequest<SystemStatus>('/system/status');
      setSystemStatus(status);
      if (!status.aiConfigured && status.allowLocalSynthesisFallback) {
        // Keep user choice if explicitly set; otherwise UI presents clear prompt
      }
    } catch {
      // ignore initial status fetch error
    }
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const data = await apiRequest<{ user: AuthUser }>('/auth/me');
      setUser(data.user);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshUser();
    void refreshSystemStatus();
  }, [refreshUser, refreshSystemStatus]);

  const login = useCallback(async (email: string, password: string) => {
    const data = await apiRequest<{ user: AuthUser }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setUser(data.user);
  }, []);

  const signup = useCallback(async (email: string, password: string, displayName: string) => {
    const data = await apiRequest<{ user: AuthUser }>('/auth/signup', {
      method: 'POST',
      body: JSON.stringify({ email, password, displayName }),
    });
    setUser(data.user);
  }, []);

  const logout = useCallback(async () => {
    await apiRequest('/auth/logout', { method: 'POST' });
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        systemStatus,
        localHeuristicOptIn,
        setLocalHeuristicOptIn,
        refreshUser,
        refreshSystemStatus,
        login,
        signup,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
