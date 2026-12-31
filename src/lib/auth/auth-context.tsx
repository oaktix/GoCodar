'use client';

import React, { createContext, useContext, useState, useEffect, useMemo, useCallback } from 'react';
import type { Session } from '@supabase/supabase-js';
import { storeAiKey, clearAiKey } from '@/lib/security/key-store';
import { DEFAULT_CLIENT_OPENROUTER_MODEL } from '@/lib/ai/defaults';
import { getBrowserSupabase, setAccessToken } from '@/lib/supabase/browser';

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

/** Preferences stored on this device, keyed by Supabase user id. Identity is never stored here. */
type Prefs = Omit<UserProfile, 'id' | 'email' | 'fullName' | 'avatarUrl' | 'githubConnected' | 'githubUsername' | 'githubAccessToken'>;

const DEFAULT_PREFS: Prefs = {
  aiKeyConnected: false,
  supabaseConnected: false,
  planId: 'builder',
  isOnboarded: false,
};

const PREFS_PREFIX = 'gocodar_prefs:';

interface AuthContextType {
  user: UserProfile | null;
  isAuthenticated: boolean;
  isOnboarded: boolean;
  /** true until the session and saved preferences have loaded. Gate UI on this. */
  isHydrating: boolean;
  isAuthModalOpen: boolean;
  openAuthModal: () => void;
  closeAuthModal: () => void;
  login: (email: string) => Promise<void>;
  register: (email: string, fullName: string) => Promise<void>;
  loginWithGitHub: () => void;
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

function githubLoginOf(session: Session | null): string | undefined {
  const meta = (session?.user?.user_metadata || {}) as Record<string, unknown>;
  const login = typeof meta.user_name === 'string' ? meta.user_name : typeof meta.preferred_username === 'string' ? meta.preferred_username : undefined;
  return login || undefined;
}

function readPrefs(userId: string): Prefs {
  try {
    const raw = localStorage.getItem(PREFS_PREFIX + userId);
    return raw ? { ...DEFAULT_PREFS, ...(JSON.parse(raw) as Partial<Prefs>) } : DEFAULT_PREFS;
  } catch {
    return DEFAULT_PREFS;
  }
}

function writePrefs(userId: string, prefs: Prefs): void {
  try {
    localStorage.setItem(PREFS_PREFIX + userId, JSON.stringify(prefs));
  } catch {
    // Storage disabled: preferences last for this page only.
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [prefs, setPrefs] = useState<Prefs | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);

  // Restore the Supabase session (and finish the GitHub redirect) and follow future changes.
  useEffect(() => {
    const sb = getBrowserSupabase();
    if (!sb) {
      setAuthReady(true);
      return;
    }
    let active = true;
    sb.auth.getSession().then(({ data }) => {
      if (!active) return;
      setSession(data.session);
      setAccessToken(data.session?.access_token ?? null);
      setAuthReady(true);
    });
    const { data: sub } = sb.auth.onAuthStateChange((_event, next) => {
      setSession(next);
      setAccessToken(next?.access_token ?? null);
    });
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  // Load this user's saved preferences whenever the signed-in user changes.
  const userId = session?.user?.id ?? null;
  useEffect(() => {
    if (!userId) {
      setPrefs(null);
      return;
    }
    setPrefs(readPrefs(userId));
  }, [userId]);

  const updatePrefs = useCallback(
    (patch: Partial<Prefs>) => {
      if (!userId) return;
      const next = { ...(prefs ?? DEFAULT_PREFS), ...patch };
      setPrefs(next);
      writePrefs(userId, next);
    },
    [userId, prefs]
  );

  const user = useMemo<UserProfile | null>(() => {
    if (!session || !prefs) return null;
    const u = session.user;
    const meta = (u.user_metadata || {}) as Record<string, unknown>;
    const login = githubLoginOf(session);
    return {
      ...prefs,
      id: u.id,
      email: u.email ?? '',
      fullName: (typeof meta.full_name === 'string' && meta.full_name) || login,
      avatarUrl: typeof meta.avatar_url === 'string' ? meta.avatar_url : undefined,
      githubConnected: Boolean(login),
      githubUsername: login,
      // Only present right after GitHub sign-in or while the session keeps it; used for GitHub API calls.
      githubAccessToken: session.provider_token ?? undefined,
    };
  }, [session, prefs]);

  const openAuthModal = useCallback(() => setIsAuthModalOpen(true), []);
  const closeAuthModal = useCallback(() => setIsAuthModalOpen(false), []);

  const loginWithGitHub = useCallback(() => {
    const sb = getBrowserSupabase();
    if (!sb) return;
    void sb.auth.signInWithOAuth({
      provider: 'github',
      options: {
        redirectTo: `${window.location.origin}/app`,
        // repo: read and write repository contents for the agent branches. read:user: profile.
        scopes: 'repo read:user',
      },
    });
  }, []);

  const selectRepo = (repo: string, branch = 'main') => updatePrefs({ selectedRepo: repo, selectedBranch: branch });

  const connectAiKey = (provider: string, apiKey: string, model?: string) => {
    if (apiKey) storeAiKey(apiKey);
    updatePrefs({
      aiKeyConnected: true,
      aiProvider: provider,
      aiModel:
        model ||
        (provider === 'anthropic'
          ? 'claude-sonnet-5-6'
          : provider === 'openai'
          ? 'gpt-6.2-sol'
          : provider === 'gemini'
          ? 'gemini-3.8-flash'
          : DEFAULT_CLIENT_OPENROUTER_MODEL),
    });
  };

  const connectSupabase = (url: string, publishableKey: string) =>
    updatePrefs({ supabaseConnected: true, supabaseUrl: url, supabasePublishableKey: publishableKey });

  const updateTheme = (theme: string) => updatePrefs({ theme });
  const updatePlan = (planId: 'free' | 'builder' | 'pro' | 'team') => updatePrefs({ planId });
  const completeOnboarding = () => updatePrefs({ isOnboarded: true });

  const logout = useCallback(() => {
    clearAiKey();
    setAccessToken(null);
    void getBrowserSupabase()?.auth.signOut();
    setSession(null);
  }, []);

  const deleteAccount = async () => {
    if (userId) {
      try {
        localStorage.removeItem(PREFS_PREFIX + userId);
      } catch {}
    }
    logout();
  };

  const login = async () => loginWithGitHub();
  const register = async () => loginWithGitHub();

  const isHydrating = !authReady || (Boolean(session) && prefs === null);
  const isOnboarded = Boolean(user?.isOnboarded && user?.githubConnected && user?.selectedRepo && user?.aiKeyConnected);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        isOnboarded,
        isHydrating,
        isAuthModalOpen,
        openAuthModal,
        closeAuthModal,
        login,
        register,
        loginWithGitHub,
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
