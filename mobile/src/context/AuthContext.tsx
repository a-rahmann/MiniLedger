import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { User, UpdateProfilePayload } from '../types';
import { api } from '../services/api';

interface AuthContextType {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (phoneNumber: string, otp: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  updateUserProfile: (data: UpdateProfilePayload) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Initialize local device profile on launch (no login required)
  useEffect(() => {
    async function initLocalUser() {
      try {
        const meRes = await api.getMe();
        if (meRes.user) {
          setUser(meRes.user);
        }
      } catch (err) {
        console.error('[LocalAuth] Failed to load local profile:', err);
      } finally {
        setIsLoading(false);
      }
    }

    initLocalUser();
  }, []);

  const login = async (_phoneNumber: string, _otp: string) => {
    const meRes = await api.getMe();
    if (meRes.user) {
      setUser(meRes.user);
    }
  };

  const logout = async () => {
    // No-op in offline local-storage mode
  };

  const refreshUser = async () => {
    try {
      const meRes = await api.getMe();
      if (meRes.user) {
        setUser(meRes.user);
      }
    } catch (err) {
      console.error('[LocalAuth] Failed to refresh local profile:', err);
    }
  };

  const updateUserProfile = async (data: UpdateProfilePayload) => {
    const res = await api.updateProfile(data);
    if (res.user) {
      setUser(res.user);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token: 'local-device-session',
        isLoading,
        isAuthenticated: true,
        login,
        logout,
        refreshUser,
        updateUserProfile
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
