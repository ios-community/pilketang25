'use client';

import { treaty } from '@elysiajs/eden';
import type { App } from 'api';
import type React from 'react';
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';

interface UserProfile {
  id: string;
  name: string;
  email: string;
  nim: string;
  role: string;
  profile_picture: string | null;
  has_voted: boolean;
  is_scanned: boolean;
}

interface AuthContextType {
  user: UserProfile | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  logout: () => Promise<void>;
  refetchUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const api = treaty<App>(process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001', {
  fetch: { credentials: 'include' },
});

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const isMountedRef = useRef(true);

  const fetchMe = useCallback(async () => {
    try {
      const { data } = await api.api.auth.me.get();
      if (data && 'result' in data && data.result) {
        if (isMountedRef.current) {
          const profile = data.result;
          setUser({
            id: profile.id,
            name: profile.name,
            email: profile.email,
            nim: profile.nim,
            role: profile.role,
            profile_picture: profile.profilePicture ?? null,
            has_voted: profile.hasVoted,
            is_scanned: profile.isScanned,
          });
        }
      } else {
        if (isMountedRef.current) setUser(null);
      }
    } catch {
      if (isMountedRef.current) setUser(null);
    } finally {
      if (isMountedRef.current) setIsLoading(false);
    }
  }, []);

  const logout = useCallback(async () => {
    await api.api.auth.logout.post();
    if (isMountedRef.current) setUser(null);
    window.location.href = '/login';
  }, []);

  useEffect(() => {
    fetchMe();
    return () => {
      isMountedRef.current = false;
    };
  }, [fetchMe]);

  return (
    <AuthContext.Provider
      value={{ user, isAuthenticated: !!user, isLoading, logout, refetchUser: fetchMe }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};
