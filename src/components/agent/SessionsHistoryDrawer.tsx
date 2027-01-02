'use client';

import React, { useState } from 'react';

export interface ChatSession {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  model: string;
  provider: string;
  repo?: string;
  messages: any[];
}

interface SessionsHistoryDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  sessions: ChatSession[];
  activeSessionId: string;
  onSelectSession: (id: string) => void;
  onNewSession: () => void;
  onDeleteSession: (id: string) => void;
  onRenameSession: (id: string, newTitle: string) => void;
}

const PRIMARY_BUTTON =
  'inline-flex items-center justify-center rounded-full bg-action text-on-action px-[22px] py-[11px] font-normal';

export function SessionsHistoryDrawer({
  isOpen,
  onClose,
  sessions,
  activeSessionId,
  onSelectSession,
  onNewSession,
  onDeleteSession,
  onRenameSession,
}: SessionsHistoryDrawerProps) {
  const [search, setSearch] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');

  if (!isOpen) return null;

  const filteredSessions = sessions.filter((s) =>
    s.title.toLowerCase().includes(search.toLowerCase()) ||
    s.model.toLowerCase().includes(search.toLowerCase())
  );

  const formatRelativeTime = (timestamp: number) => {
    const diff = Date.now() - timestamp;
    const minutes = Math.floor(diff / 60000);
    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    if (days < 7) return `${days}d ago`;
    return new Date(timestamp).toLocaleDateString([], { month: 'short', day: 'numeric' });
  };

  const handleStartRename = (session: ChatSession, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingId(session.id);
    setEditTitle(session.title);
  };

  const handleSaveRename = (id: string, e: React.FormEvent) => {
    e.preventDefault();
    if (editTitle.trim()) {
      onRenameSession(id, editTitle.trim());
    }
    setEditingId(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex font-sans">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/40 transition-opacity"
        onClick={onClose}
      />

      {/* Drawer Panel */}
      <div className="relative w-full max-w-sm h-full bg-card border-r border-hairline flex flex-col z-10 text-ink">
        {/* Header */}
        <div className="p-4 border-b border-hairline flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-ink">
                Conversation history
              </h2>
              <span className="rounded-full text-xs px-2.5 py-0.5 font-semibold text-action bg-action/10">
                {`${sessions.length} threads`}
              </span>
            </div>
            <p className="text-xs text-ink-muted mt-0.5">
              Persistent memory across models & repos
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full bg-parchment text-ink transition"
            title="Close Drawer"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* New Chat Action Button */}
        <div className="p-3 border-b border-hairline">
          <button
            onClick={() => {
              onNewSession();
              onClose();
            }}
            className={`${PRIMARY_BUTTON} w-full gap-2 text-sm cursor-pointer transition`}
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            Start new conversation
          </button>
        </div>

        {/* Search Input */}
        <div className="p-3 border-b border-hairline">
          <div className="relative">
            <input
              type="text"
              placeholder="Search conversations..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-8 pr-3 py-2 bg-parchment border border-hairline rounded-full text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:border-action transition"
            />
            <svg
              className="w-3.5 h-3.5 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
              />
            </svg>
          </div>
        </div>

        {/* Sessions List */}
        <div className="flex-1 overflow-y-auto p-3 space-y-2" data-lenis-prevent>
          {filteredSessions.length === 0 ? (
            <div className="p-6 text-center text-xs text-ink-muted space-y-1">
              <p className="text-ink font-semibold">{search.trim() ? 'No matching conversations' : 'No conversations yet'}</p>
              <p>{search.trim() ? 'Try a different search term.' : 'Start a new conversation to see it listed here.'}</p>
            </div>
          ) : (
            filteredSessions.map((session) => {
              const isActive = session.id === activeSessionId;
              const isEditing = editingId === session.id;

              return (
                <div
                  key={session.id}
                  onClick={() => {
                    onSelectSession(session.id);
                    onClose();
                  }}
                  className={`p-3 rounded-lg border transition cursor-pointer group relative ${
                    isActive
                      ? 'border-action bg-parchment'
                      : 'border-hairline bg-canvas hover:bg-parchment'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    {isEditing ? (
                      <form
                        onSubmit={(e) => handleSaveRename(session.id, e)}
                        className="flex-1 flex items-center gap-1"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <input
                          type="text"
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          className="flex-1 px-2 py-1 bg-card border border-action rounded-sm text-xs text-ink focus:outline-none"
                          autoFocus
                        />
                        <button
                          type="submit"
                          className="px-2.5 py-1 rounded-full bg-action text-on-action text-xs"
                        >
                          Save
                        </button>
                      </form>
                    ) : (
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          {isActive && (
                            <span className="w-1.5 h-1.5 rounded-full bg-action shrink-0" />
                          )}
                          <h4 className="text-sm font-semibold text-ink truncate">
                            {session.title || 'Untitled Session'}
                          </h4>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 mt-1.5 text-xs text-ink-muted">
                          <span>{formatRelativeTime(session.updatedAt)}</span>
                          <span>•</span>
                          <span className="text-action truncate max-w-[120px]">
                            {session.model.split('/').pop()?.split(':')[0] || session.model}
                          </span>
                          <span>•</span>
                          <span>{session.messages?.length || 0} msgs</span>
                        </div>
                      </div>
                    )}

                    {/* Actions on hover or active */}
                    {!isEditing && (
                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition shrink-0">
                        <button
                          onClick={(e) => handleStartRename(session, e)}
                          className="p-1 rounded-full bg-parchment text-ink-muted hover:text-ink"
                          title="Rename Thread"
                        >
                          <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                          </svg>
                        </button>
                        {sessions.length > 1 && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              if (confirm('Delete this conversation?')) {
                                onDeleteSession(session.id);
                              }
                            }}
                            className="p-1 rounded-full bg-parchment text-ink-muted hover:text-ink"
                            title="Delete Thread"
                          >
                            <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                            </svg>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer info */}
        <div className="p-3 border-t border-hairline text-center text-xs text-ink-muted">
          GoCoder Autonomous Studio • Sessions Synced
        </div>
      </div>
    </div>
  );
}
