'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import { storeAiKey, clearAiKey } from '@/lib/security/key-store';
import { DEFAULT_CLIENT_OPENROUTER_MODEL } from '@/lib/ai/defaults';

export interface UserProfile {
  id: string;
  email: string;
  fullName?: string;
  avatarUrl?: string;
  githubConnected: boolean;
  githubUsername?: string;
  githubAccessToken?: string;
  selectedRepo?: string;
  selectedBranch?: string;
  aiKeyConnected: boolean;
  aiProvider?: string;
  aiModel?: string;
  supabaseConnected: boolean;
  supabaseUrl?: string;
  supabasePublishableKey?: string;
  theme?: string;
  planId: 'free' | 'builder' | 'pro' | 'team';
  isOnboarded: boolean;
}

interface AuthContextType {
  user: UserProfile | null;
  isAuthenticated: boolean;
  isOnboarded: boolean;
  /** true until the saved session has been read from storage. Gate UI on this to avoid flashing sign-in. */
  isHydrating: boolean;
  isAuthModalOpen: boolean;
  openAuthModal: () => void;
  closeAuthModal: () => void;
  login: (email: string) => Promise<void>;
  register: (email: string, fullName: string) => Promise<void>;
  loginWithGitHub: () => void;
  connectGitHub: (username: string) => void;
  selectRepo: (repo: string, branch?: string) => void;
  connectAiKey: (provider: string, apiKey: string, model?: string) => void;
  connectSupabase: (url: string, publishableKey: string) => void;
  updateTheme: (theme: string) => void;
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
  const [isHydrating, setIsHydrating] = useState(true);

  // Load session from localStorage or parse OAuth callback payload on client side
  useEffect(() => {
    try {
      if (typeof window !== 'undefined') {
        const urlParams = new URLSearchParams(window.location.search);
        const ghSessionParam = urlParams.get('gh_session');

        if (ghSessionParam) {
          try {
            const decodedUser = JSON.parse(atob(ghSessionParam));
            saveUserSession(decodedUser);
            // Clean URL query params
            window.history.replaceState({}, document.title, window.location.pathname);
            return;
          } catch (e) {
            console.error('Failed to parse OAuth session', e);
          }
        }

        const savedUser = localStorage.getItem('gocodar_session');
        if (savedUser) {
          try {
            setUser(JSON.parse(savedUser));
          } catch {
            // Corrupt session: clear it so the user can sign in again instead of looping on a broken state.
            localStorage.removeItem('gocodar_session');
          }
        }
      }
    } catch {
      // Ignore storage errors (e.g. storage disabled)
    } finally {
      setIsHydrating(false);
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

  const loginWithGitHub = () => {
    const clientId = process.env.NEXT_PUBLIC_GITHUB_CLIENT_ID || 'Ov23li9KxBawo446k4i7';
    const redirectUri = encodeURIComponent(`${window.location.origin}/api/auth/callback/github`);
    window.location.href = `https://github.com/login/oauth/authorize?client_id=${clientId}&redirect_uri=${redirectUri}&scope=repo,user`;
  };

  const connectGitHub = (username: string) => {
    if (!user) return;
    const updated = { ...user, githubConnected: true, githubUsername: username };
    saveUserSession(updated);
  };

  const selectRepo = (repo: string, branch = 'main') => {
    if (!user) return;
    const updated = { ...user, selectedRepo: repo, selectedBranch: branch };
    saveUserSession(updated);
  };

  const connectAiKey = (provider: string, apiKey: string, model?: string) => {
    if (!user) return;
    // Persist the raw key to client-side store (obfuscated, separate from session JSON)
    storeAiKey(apiKey);
    const updated = {
      ...user,
      aiKeyConnected: true,
      aiProvider: provider,
      aiModel: model || (provider === 'anthropic' ? 'claude-sonnet-5-6' : provider === 'openai' ? 'gpt-4o' : provider === 'gemini' ? 'gemini-2.5-flash' : DEFAULT_CLIENT_OPENROUTER_MODEL),
    };
    saveUserSession(updated);
  };

  const connectSupabase = (url: string, publishableKey: string) => {
    if (!user) return;
    const updated = { ...user, supabaseConnected: true, supabaseUrl: url, supabasePublishableKey: publishableKey };
    saveUserSession(updated);
  };

  const updateTheme = (theme: string) => {
    if (!user) return;
    const updated = { ...user, theme };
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
    clearAiKey();
    saveUserSession(null);
  };

  const deleteAccount = async () => {
    saveUserSession(null);
  };

  const login = async (email: string) => {
    loginWithGitHub();
  };

  const register = async (email: string, fullName: string) => {
    loginWithGitHub();
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        isOnboarded: Boolean(user?.isOnboarded && user?.githubConnected && user?.selectedRepo && user?.aiKeyConnected),
        isHydrating,
        isAuthModalOpen,
        openAuthModal,
        closeAuthModal,
        login,
        register,
        loginWithGitHub,
        connectGitHub,
        selectRepo,
        connectAiKey,
        connectSupabase,
        updateTheme,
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
