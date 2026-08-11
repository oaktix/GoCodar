'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';

export interface UserProfile {
  id: string;
  email: string;
  fullName?: string;
  avatarUrl?: string;
  githubConnected: boolean;
  githubUsername?: string;
  planId: 'free' | 'builder' | 'pro' | 'team';
}

interface AuthContextType {
  user: UserProfile | null;
  isAuthenticated: boolean;
  isAuthModalOpen: boolean;
  openAuthModal: () => void;
  closeAuthModal: () => void;
  login: (email: string) => Promise<void>;
  register: (email: string, fullName: string) => Promise<void>;
  loginWithGitHub: () => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>({
    id: 'usr_default_builder',
    email: 'dev@gocodar.vercel.app',
    fullName: 'GoCodar Builder',
    avatarUrl: '/icon-192.png',
    githubConnected: true,
    githubUsername: 'oaktix',
    planId: 'builder',
  });
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);

  const openAuthModal = () => setIsAuthModalOpen(true);
  const closeAuthModal = () => setIsAuthModalOpen(false);

  const login = async (email: string) => {
    setUser({
      id: `usr_${Date.now()}`,
      email,
      fullName: email.split('@')[0],
      githubConnected: true,
      githubUsername: 'oaktix',
      planId: 'free',
    });
    setIsAuthModalOpen(false);
  };

  const register = async (email: string, fullName: string) => {
    setUser({
      id: `usr_${Date.now()}`,
      email,
      fullName,
      githubConnected: false,
      planId: 'free',
    });
    setIsAuthModalOpen(false);
  };

  const loginWithGitHub = () => {
    window.location.href = `https://github.com/login/oauth/authorize?client_id=${process.env.NEXT_PUBLIC_GITHUB_CLIENT_ID || 'mock'}&redirect_uri=https://gocodar.vercel.app/api/auth/callback/github&scope=repo,user`;
  };

  const logout = () => {
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        isAuthModalOpen,
        openAuthModal,
        closeAuthModal,
        login,
        register,
        loginWithGitHub,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
