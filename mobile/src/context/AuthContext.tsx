import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { User, UpdateProfilePayload } from '../types';
import { api, getAuthToken, saveAuthToken, removeAuthToken } from '../services/api';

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
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Restore session from SecureStore on launch
  useEffect(() => {
    async function restoreSession() {
      try {
        const storedToken = await getAuthToken();
        if (storedToken) {
          setToken(storedToken);
          try {
            const meRes = await api.getMe();
            if (meRes.user) {
              setUser(meRes.user);
            }
          } catch (meError) {
            console.warn('[Auth] Stored token invalid or expired. Logging out:', meError);
            await removeAuthToken();
            setToken(null);
            setUser(null);
          }
        }
      } catch (err) {
        console.error('[Auth] Failed to restore session:', err);
      } finally {
        setIsLoading(false);
      }
    }

    restoreSession();
  }, []);

  const login = async (phoneNumber: string, otp: string) => {
    const res = await api.verifyOtp(phoneNumber, otp);
    if (res.token && res.user) {
      await saveAuthToken(res.token);
      setToken(res.token);
      setUser(res.user);
    }
  };

  const logout = async () => {
    try {
      await removeAuthToken();
    } finally {
      setToken(null);
      setUser(null);
    }
  };

  const refreshUser = async () => {
    try {
      const meRes = await api.getMe();
      if (meRes.user) {
        setUser(meRes.user);
      }
    } catch (err) {
      console.error('[Auth] Failed to refresh user profile:', err);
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
        token,
        isLoading,
        isAuthenticated: !!token && !!user,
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
