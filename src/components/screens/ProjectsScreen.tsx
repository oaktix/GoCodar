'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useAuth } from '@/lib/auth/auth-context';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { ListRowSkeleton } from '@/components/ui/SkeletonLoader';

interface Repo {
  id: number;
  full_name: string;
  default_branch: string;
  private: boolean;
  updated_at: string;
}

interface ProjectsScreenProps {
  onOpen: () => void;
}

/** Projects: the signed-in user's GitHub repositories. Tapping one makes it the current project. */
export function ProjectsScreen({ onOpen }: ProjectsScreenProps) {
  const { user, selectRepo, loginWithGitHub } = useAuth();
  const token = user?.githubAccessToken;
  const [repos, setRepos] = useState<Repo[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    setError(null);
    fetch('https://api.github.com/user/repos?sort=updated&per_page=100', {
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json' },
    })
      .then(async (res) => {
        if (res.status === 401 || res.status === 403) throw new Error('auth');
        if (!res.ok) throw new Error('other');
        const data = (await res.json()) as Repo[];
        if (!cancelled) setRepos(Array.isArray(data) ? data : []);
      })
      .catch((err: Error) => {
        if (!cancelled) setError(err.message === 'auth' ? 'auth' : 'other');
      });
    return () => {
      cancelled = true;
    };
  }, [token, reloadToken]);

  const filtered = useMemo(() => {
    if (!repos) return [];
    const q = query.trim().toLowerCase();
    return q ? repos.filter((r) => r.full_name.toLowerCase().includes(q)) : repos;
  }, [repos, query]);

  if (!token) {
    return (
      <div className="p-4 sm:p-6 max-w-3xl mx-auto">
        <EmptyState
          eyebrow="GITHUB"
          title="Sign in with GitHub to see your projects"
          description="Your repositories come from GitHub. Sign in again to load them."
          actionLabel="Sign in with GitHub"
          onAction={loginWithGitHub}
        />
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 space-y-4 max-w-3xl mx-auto">
      <header className="space-y-1">
        <p className="text-[11px] font-mono uppercase tracking-wider text-white/50">Projects</p>
        <h1 className="text-xl font-bold tracking-tight">Your repositories</h1>
      </header>

      {repos !== null && repos.length > 0 && (
        <input
          type="search"
          aria-label="Search projects"
          placeholder="Search projects"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="w-full min-h-[48px] px-4 rounded-xl bg-[#070724] border border-white/10 text-sm placeholder-white/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#c8f6f9]"
        />
      )}

      {repos === null && !error && (
        <div className="rounded-2xl border border-white/10 bg-[#070724]">
          <ListRowSkeleton rows={5} />
        </div>
      )}

      {error === 'auth' && (
        <ErrorState
          title="GitHub access expired"
          message="Your GitHub session no longer allows reading repositories."
          remedy="Sign in with GitHub again to reconnect."
          actionLabel="TRY AGAIN"
          onRetry={() => setReloadToken((n) => n + 1)}
        />
      )}
      {error === 'other' && (
        <ErrorState
          title="Could not load projects"
          message="GitHub did not answer. Check your connection and try again."
          actionLabel="RETRY"
          onRetry={() => setReloadToken((n) => n + 1)}
        />
      )}

      {repos !== null && repos.length === 0 && (
        <EmptyState
          eyebrow="NO REPOSITORIES"
          title="No repositories found"
          description="Create a repository on GitHub, then come back here to start an agent on it."
        />
      )}

      {repos !== null && repos.length > 0 && filtered.length === 0 && (
        <p className="text-sm text-white/55 p-4 text-center">No projects match “{query}”.</p>
      )}

      {filtered.length > 0 && (
        <ul className="space-y-2">
          {filtered.map((r) => {
            const selected = user?.selectedRepo === r.full_name;
            return (
              <li key={r.id}>
                <button
                  type="button"
                  onClick={() => {
                    selectRepo(r.full_name, r.default_branch || 'main');
                    onOpen();
                  }}
                  aria-current={selected ? 'true' : undefined}
                  className={`w-full min-h-[64px] text-left flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 transition ${
                    selected ? 'border-[#c8f6f9]/60 bg-[#c8f6f9]/5' : 'border-white/10 bg-[#070724] active:bg-white/5'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold truncate">{r.full_name}</p>
                    <p className="text-[11px] text-white/50 font-mono truncate">
                      {r.default_branch} · {r.private ? 'private' : 'public'}
                    </p>
                  </div>
                  <span className="shrink-0 text-[12px] font-mono text-[#c8f6f9]">{selected ? 'Current' : 'Open'}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
