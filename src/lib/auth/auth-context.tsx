'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';

export interface UserProfile {
  id: string;
  email: string;
  fullName?: string;
  avatarUrl?: string;
  githubConnected: boolean;
  githubUsername?: string;
  aiKeyConnected: boolean;
  aiProvider?: string;
  supabaseConnected: boolean;
  planId: 'free' | 'builder' | 'pro' | 'team';
  isOnboarded: boolean;
}

interface AuthContextType {
  user: UserProfile | null;
  isAuthenticated: boolean;
  isOnboarded: boolean;
  isAuthModalOpen: boolean;
  openAuthModal: () => void;
  closeAuthModal: () => void;
  login: (email: string) => Promise<void>;
  register: (email: string, fullName: string) => Promise<void>;
  loginWithGitHub: () => void;
  connectGitHub: (username: string) => void;
  connectAiKey: (provider: string, apiKey: string) => void;
  connectSupabase: (url: string, anonKey: string) => void;
  updatePlan: (planId: 'free' | 'builder' | 'pro' | 'team') => void;
  completeOnboarding: () => void;
  logout: () => void;
  deleteAccount: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  // ZERO dummy user by default — user starts as null!
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);

  // Load session from localStorage on client side
  useEffect(() => {
    try {
      const savedUser = localStorage.getItem('gocodar_session');
      if (savedUser) {
        setUser(JSON.parse(savedUser));
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const saveUserSession = (updatedUser: UserProfile | null) => {
    setUser(updatedUser);
    try {
      if (updatedUser) {
        localStorage.setItem('gocodar_session', JSON.stringify(updatedUser));
      } else {
        localStorage.removeItem('gocodar_session');
      }
    } catch {}
  };

  const openAuthModal = () => setIsAuthModalOpen(true);
  const closeAuthModal = () => setIsAuthModalOpen(false);

  const login = async (email: string) => {
    const newUser: UserProfile = {
      id: `usr_${Date.now()}`,
      email,
      fullName: email.split('@')[0],
      githubConnected: false,
      aiKeyConnected: false,
      supabaseConnected: false,
      planId: 'free',
      isOnboarded: false,
    };
    saveUserSession(newUser);
    setIsAuthModalOpen(false);
  };

  const register = async (email: string, fullName: string) => {
    const newUser: UserProfile = {
      id: `usr_${Date.now()}`,
      email,
      fullName,
      githubConnected: false,
      aiKeyConnected: false,
      supabaseConnected: false,
      planId: 'free',
      isOnboarded: false,
    };
    saveUserSession(newUser);
    setIsAuthModalOpen(false);
  };

  const loginWithGitHub = () => {
    const clientId = process.env.NEXT_PUBLIC_GITHUB_CLIENT_ID;
    if (clientId && clientId !== 'mock') {
      const redirectUri = encodeURIComponent(`${window.location.origin}/api/auth/callback/github`);
      window.location.href = `https://github.com/login/oauth/authorize?client_id=${clientId}&redirect_uri=${redirectUri}&scope=repo,user`;
    } else {
      // In development or when OAuth app ID is not configured, prompt the user for their GitHub handle
      const userHandle = prompt('Enter your GitHub username to connect:', 'github-user') || 'github-user';
      const mockGitHubUser: UserProfile = {
        id: `gh_usr_${Date.now()}`,
        email: `${userHandle}@users.noreply.github.com`,
        fullName: userHandle,
        avatarUrl: `https://github.com/${userHandle}.png`,
        githubConnected: true,
        githubUsername: userHandle,
        aiKeyConnected: true,
        aiProvider: 'openrouter',
        supabaseConnected: false,
        planId: 'free',
        isOnboarded: true,
      };
      saveUserSession(mockGitHubUser);
      setIsAuthModalOpen(false);
    }
  };

  const connectGitHub = (username: string) => {
    if (!user) return;
    const updated = { ...user, githubConnected: true, githubUsername: username };
    saveUserSession(updated);
  };

  const connectAiKey = (provider: string, apiKey: string) => {
    if (!user) return;
    const updated = { ...user, aiKeyConnected: true, aiProvider: provider };
    saveUserSession(updated);
  };

  const connectSupabase = (url: string, anonKey: string) => {
    if (!user) return;
    const updated = { ...user, supabaseConnected: true };
    saveUserSession(updated);
  };

  const updatePlan = (planId: 'free' | 'builder' | 'pro' | 'team') => {
    if (!user) return;
    const updated = { ...user, planId };
    saveUserSession(updated);
  };

  const completeOnboarding = () => {
    if (!user) return;
    const updated = { ...user, isOnboarded: true };
    saveUserSession(updated);
  };

  const logout = () => {
    saveUserSession(null);
  };

  const deleteAccount = async () => {
    saveUserSession(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        isOnboarded: Boolean(user?.isOnboarded && user?.githubConnected && user?.aiKeyConnected),
        isAuthModalOpen,
        openAuthModal,
        closeAuthModal,
        login,
        register,
        loginWithGitHub,
        connectGitHub,
        connectAiKey,
        connectSupabase,
        updatePlan,
        completeOnboarding,
        logout,
        deleteAccount,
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
