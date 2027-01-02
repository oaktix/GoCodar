'use client';

import React, { useState, useRef, useEffect, useMemo } from 'react';
import { gsap } from 'gsap';
import { restorePushSubscription, subscribeToPushNotifications, sendLocalNotification } from '@/lib/notifications/push-service';
import { retrieveAiKey } from '@/lib/security/key-store';
import { useAuth } from '@/lib/auth/auth-context';
import { DEFAULT_CLIENT_OPENROUTER_MODEL, sanitizeModel } from '@/lib/ai/defaults';

import { MessageSkeleton } from '@/components/ui/SkeletonLoader';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { ShimmerBadge } from '@/components/ui/ShimmerBadge';
import { SessionsHistoryDrawer, ChatSession } from './SessionsHistoryDrawer';
import { ModelSwitcherModal } from './ModelSwitcherModal';
import { startRun, streamRunEvents, cancelRun } from '@/lib/agent/run-client';
import type { AgentPlan } from '@/lib/agent/plan';
import { classifyErrorText, classifyFailure, describeUiError, UiErrorCode } from '@/lib/errors/ui-errors';
import { failureInfo, isFailureCode, FailureCode } from '@/lib/errors/failure-codes';
import { FailureCard } from './FailureCard';
import { FreeModelNotice, isFreeModelId } from '@/components/ui/FreeModelNotice';

/** GitHub App install page. Undefined when the app slug is not configured; the install action is then hidden. */
const GITHUB_APP_SLUG = process.env.NEXT_PUBLIC_GITHUB_APP_SLUG;
const GITHUB_APP_INSTALL_URL = GITHUB_APP_SLUG
  ? `https://github.com/apps/${GITHUB_APP_SLUG}/installations/new`
  : undefined;

export interface ToolActivity {
  id: string;
  tool: string;
  args?: Record<string, any>;
  status: 'running' | 'done' | 'error';
  result?: string;
  error?: string;
}

export interface PlanStep {
  id: string;
  description: string;
  status: 'pending' | 'in_progress' | 'completed';
}

export interface ChatMessage {
  id: string;
  sender: 'user' | 'agent';
  content: string;
  timestamp: string;
  status?: 'queued' | 'thinking' | 'done' | 'error' | 'stopped' | 'needs_input';
  /** Set on the user message that approved a plan. A retry of that message keeps the approval. */
  approvedPlan?: AgentPlan;
  /** A plan the agent proposed, waiting for the user to approve it or reply with changes. */
  plan?: AgentPlan;
  turnLimitReached?: boolean;
  suggestedPrompt?: string;
  /** Set when a paused execution can resume: the steps that are still left. */
  resumePlan?: AgentPlan;
  rounds?: number;
  isSystemNotice?: boolean;
  /** Set when the failure is known locally (e.g. no key connected). Otherwise classified from text. */
  errorCode?: UiErrorCode;
  /** Set when a run failed or stopped early. Rendered as a FailureCard. `remaining` lists unfinished steps. */
  failure?: { code: FailureCode; detail?: string; remaining?: string[] };
  persona?: { title: string; icon: string };
  tools?: ToolActivity[];
  planSteps?: PlanStep[];
  planApproved?: boolean;
  objectiveId?: string;
  mergeInfo?: {
    baseBranch: string;
    agentBranch: string;
    status: 'pending' | 'merged' | 'discarded';
    filesChanged?: number;
    additions?: number;
    deletions?: number;
  };
}

function cleanOutput(text: string): string {
  return text || '';
}

/** Build the failure stored on a message. Uses the engine's code when it is known, otherwise classifies the text. */
function failureFromEvent(code: unknown, detail: string, remaining?: string[]): NonNullable<ChatMessage['failure']> {
  const resolved: FailureCode = isFailureCode(code) ? code : classifyFailure(detail);
  return { code: resolved, detail: detail.trim() || undefined, remaining };
}

export function ChatView() {
  const { user, connectAiKey } = useAuth();

  const createDefaultSession = (initialModel?: string, initialProvider?: string): ChatSession => ({
    id: `session_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    title: 'Workspace Chat',
    createdAt: Date.now(),
    updatedAt: Date.now(),
    model: initialModel || DEFAULT_CLIENT_OPENROUTER_MODEL,
    provider: initialProvider || 'openrouter',
    repo: user?.selectedRepo,
    messages: [
      {
        id: '1',
        sender: 'agent',
        content: `Connected to ${initialProvider || 'OpenRouter'} using ${initialModel || DEFAULT_CLIENT_OPENROUTER_MODEL}. Ask a question, or describe a change. For a change I will propose a plan for your approval before anything is written to ${user?.selectedBranch || 'main'}.`,
        timestamp: 'Just now',
      },
    ],
  });

  // Persistent Multi-Session Conversation Store
  const [sessions, setSessions] = useState<ChatSession[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('gocodar_chat_sessions_v1');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed) && parsed.length > 0) {
            // Only sanitize when the session knows its provider; otherwise the active-session step decides.
            return parsed.map((s: ChatSession) => (s.provider ? { ...s, model: sanitizeModel(s.provider, s.model) } : s));
          }
        }
        // Backward-compatibility: migrate existing single-session messages
        const oldSaved = localStorage.getItem('gocodar_chat_messages');
        if (oldSaved) {
          const parsedOld = JSON.parse(oldSaved);
          if (Array.isArray(parsedOld) && parsedOld.length > 0) {
            const firstUser = parsedOld.find((m: any) => m.sender === 'user');
            const title = firstUser
              ? firstUser.content.replace(/^\[Mode: (PLAN|BUILD)\]\n/, '').slice(0, 36)
              : 'Previous Conversation';
            return [
              {
                id: `session_${Date.now()}`,
                title,
                createdAt: Date.now(),
                updatedAt: Date.now(),
                model: user?.aiModel || DEFAULT_CLIENT_OPENROUTER_MODEL,
                provider: user?.aiProvider || 'openrouter',
                repo: user?.selectedRepo,
                messages: parsedOld,
              },
            ];
          }
        }
      } catch {}
    }
    return [createDefaultSession(user?.aiModel, user?.aiProvider)];
  });

  const [activeSessionId, setActiveSessionId] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      const savedId = localStorage.getItem('gocodar_active_session_id');
      if (savedId) return savedId;
    }
    return sessions[0]?.id || `session_${Date.now()}`;
  });

  const [isSessionsDrawerOpen, setIsSessionsDrawerOpen] = useState(false);
  const [isModelPickerOpen, setIsModelPickerOpen] = useState(false);

  // Active Session and derived messages
  // Sessions remember the model they were started with. A retired model is replaced before it is used.
  const activeSession = useMemo(() => {
    const s = sessions.find((x) => x.id === activeSessionId) || sessions[0] || createDefaultSession(user?.aiModel, user?.aiProvider);
    const provider = s.provider || user?.aiProvider || 'openrouter';
    return { ...s, provider, model: sanitizeModel(provider, s.model || user?.aiModel) };
  }, [sessions, activeSessionId, user?.aiModel, user?.aiProvider]);

  const messages = activeSession.messages;

  // Custom setMessages updater that updates activeSession within sessions
  const setMessages = (updater: React.SetStateAction<ChatMessage[]>) => {
    setSessions((prevSessions) => {
      const currentId = activeSession?.id || activeSessionId;
      return prevSessions.map((s) => {
        if (s.id !== currentId) return s;
        const newMessages = typeof updater === 'function' ? updater(s.messages) : updater;

        // Auto-title from the first user prompt if still using default title
        let newTitle = s.title;
        if (s.title === 'Workspace Chat' || s.title === 'New Workspace Session' || s.title === 'Untitled Session') {
          const firstUser = newMessages.find((m) => m.sender === 'user');
          if (firstUser) {
            newTitle = firstUser.content.replace(/^\[Mode: (PLAN|BUILD)\]\n/, '').slice(0, 36) + (firstUser.content.length > 36 ? '...' : '');
          }
        }

        return {
          ...s,
          messages: newMessages,
          title: newTitle,
          updatedAt: Date.now(),
        };
      });
    });
  };

  // Sync sessions & activeSessionId to localStorage
  useEffect(() => {
    if (typeof window !== 'undefined' && sessions.length > 0) {
      try {
        localStorage.setItem('gocodar_chat_sessions_v1', JSON.stringify(sessions));
        localStorage.setItem('gocodar_active_session_id', activeSessionId);
        const currentMsgs = sessions.find((s) => s.id === activeSessionId)?.messages;
        if (currentMsgs) {
          localStorage.setItem('gocodar_chat_messages', JSON.stringify(currentMsgs));
        }
      } catch {}
    }
  }, [sessions, activeSessionId]);

  const handleNewSession = () => {
    const fresh = createDefaultSession(user?.aiModel, user?.aiProvider);
    setSessions((prev) => [fresh, ...prev]);
    setActiveSessionId(fresh.id);
    showToast('Started new conversation thread');
  };

  const handleSelectSession = (id: string) => {
    setActiveSessionId(id);
  };

  const handleDeleteSession = (id: string) => {
    setSessions((prev) => {
      const remaining = prev.filter((s) => s.id !== id);
      if (remaining.length === 0) {
        const fresh = createDefaultSession(user?.aiModel, user?.aiProvider);
        setActiveSessionId(fresh.id);
        return [fresh];
      }
      if (activeSessionId === id) {
        setActiveSessionId(remaining[0].id);
      }
      return remaining;
    });
    showToast('Conversation deleted');
  };

  const handleRenameSession = (id: string, newTitle: string) => {
    setSessions((prev) =>
      prev.map((s) => (s.id === id ? { ...s, title: newTitle, updatedAt: Date.now() } : s))
    );
    showToast('Conversation renamed');
  };

  const handleSelectModel = (modelId: string, modelProvider: string) => {
    const activeKey = retrieveAiKey() || '';
    connectAiKey(modelProvider, activeKey, modelId);

    // Update active session model
    setSessions((prev) =>
      prev.map((s) => (s.id === activeSessionId ? { ...s, model: modelId, provider: modelProvider, updatedAt: Date.now() } : s))
    );

    const modelShort = modelId.split('/').pop() || modelId;
    const sysNotice: ChatMessage = {
      id: `sys_${Date.now()}`,
      sender: 'agent',
      content: `Switched AI model to ${modelShort} (${modelProvider}). Context & chat history preserved.`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      status: 'done',
      isSystemNotice: true,
    };

    setMessages((prev) => [...prev, sysNotice]);
    showToast(`Model switched to ${modelShort}`);
  };

  const [input, setInput] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [activeToolStatus, setActiveToolStatus] = useState<string>('');
  const [activePersona, setActivePersona] = useState<{ title: string; icon: string } | null>(null);
  /** Agent messages whose activity log is open. The log is hidden by default to keep the chat to results. */
  const [openLogIds, setOpenLogIds] = useState<Set<string>>(() => new Set());
  const [showAlertsPrompt, setShowAlertsPrompt] = useState(false);
  const toggleLog = (id: string) =>
    setOpenLogIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  // Re-attach an existing push subscription silently on load, so alerts keep working after a reload.
  useEffect(() => {
    void restorePushSubscription();
  }, []);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [toastText, setToastText] = useState<string | null>(null);

  const bottomRef = useRef<HTMLDivElement>(null);
  const longPressTimerRef = useRef<NodeJS.Timeout | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const pendingToolCallsRef = useRef<Record<string, { tool: string; args: Record<string, any> }>>({});
  const activeRunIdRef = useRef<string | null>(null);
  const verificationQueuedRef = useRef(false);
  const verificationPollRef = useRef<NodeJS.Timeout | null>(null);
  const messageContainerRef = useRef<HTMLDivElement>(null);

  // Together.ai / React Bits: GSAP staggered entrance for chat messages
  useEffect(() => {
    if (typeof window === 'undefined' || !messageContainerRef.current) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        '.chat-message-item',
        { opacity: 0, y: 10 },
        { opacity: 1, y: 0, duration: 0.32, stagger: 0.05, ease: 'power2.out' }
      );
    }, messageContainerRef);
    return () => ctx.revert();
  }, [messages.length]);

  useEffect(() => {
    return () => {
      if (verificationPollRef.current) clearInterval(verificationPollRef.current);
    };
  }, []);

  // Background verification: poll the run log until the worker reports a result.
  const startVerificationPolling = () => {
    if (verificationPollRef.current) clearInterval(verificationPollRef.current);
    let attempts = 0;
    verificationPollRef.current = setInterval(async () => {
      attempts++;
      const runId = activeRunIdRef.current;
      if (!runId || attempts > 60) {
        if (verificationPollRef.current) clearInterval(verificationPollRef.current);
        return;
      }
      try {
        // Self-healing: if the previous tick invocation died (timeout/crash),
        // re-fire it roughly every 30s while the job is still queued.
        const res = await fetch(`/api/verification/status?runId=${encodeURIComponent(runId)}`);
        if (!res.ok) return;
        const json = await res.json();
        const vs = json.data?.verificationStatus;
        if (!json.data?.available || !vs || vs === 'queued') return;
        if (verificationPollRef.current) clearInterval(verificationPollRef.current);
        const passed = vs === 'passed' || vs === 'skipped';
        try {
          sendLocalNotification(
            passed ? 'Build Verification Passed' : 'Build Verification Failed',
            passed
              ? 'Your project build succeeded in the background. Ready to merge.'
              : 'Background project build failed. Click to view the error.',
            '/app'
          );
        } catch {}
        setMessages((prev) => [
          ...prev,
          {
            id: `verify_${Date.now()}`,
            sender: 'agent' as const,
            content: passed
              ? 'Background build verification passed. Your changes are ready to merge in the Changes tab.'
              : `Background build verification FAILED (${vs}). Review it in the Changes tab or ask the agent to fix it.${json.data.outputPreview ? `\n\n${json.data.outputPreview}` : ''}`,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            status: passed ? ('done' as const) : ('error' as const),
          },
        ]);
      } catch {}
    }, 5000);
  };

  useEffect(() => {
    if (typeof window !== 'undefined' && messages.length > 0) {
      try {
        localStorage.setItem('gocodar_chat_messages', JSON.stringify(messages));
      } catch {}
    }
  }, [messages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, activeToolStatus, activePersona]);

  const showToast = (text: string) => {
    setToastText(text);
    setTimeout(() => setToastText(null), 2500);
  };

  const handleCopyText = (id: string, text: string) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedMsgId(id);
    showToast('Message text copied to clipboard');
    setTimeout(() => setCopiedMsgId(null), 2000);
  };

  const handleTouchStart = (id: string, text: string) => {
    longPressTimerRef.current = setTimeout(() => {
      handleCopyText(id, text);
    }, 500);
  };

  const handleTouchEnd = () => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  // Mobile Antigravity: Background Wake-Up Resume & Reconnection Listener
  useEffect(() => {
    const handleWakeUp = async () => {
      if (typeof document === 'undefined' || document.visibilityState !== 'visible') return;
      try {
        const savedRunStr = localStorage.getItem('gocodar_active_run');
        if (!savedRunStr) return;
        const savedRun = JSON.parse(savedRunStr);
        if (!savedRun.runId) return;

        // Check if run has exceeded serverless execution window (120s max duration)
        const isExpired = savedRun.startTime && Date.now() - savedRun.startTime > 120_000;

        // Check the run status from the server
        const res = await fetch(`/api/runs/status?runId=${encodeURIComponent(savedRun.runId)}`);
        
        if (!res.ok) {
          // If server returns 404 or fails and the run is older than 2 minutes, unblock client
          if (isExpired || res.status === 404) {
            setIsProcessing(false);
            setActiveToolStatus('');
            localStorage.removeItem('gocodar_active_run');
            if (typeof window !== 'undefined') {
              window.dispatchEvent(new CustomEvent('agent:processing', { detail: { active: false } }));
            }
            setMessages((prev) =>
              prev.map((msg) =>
                msg.id === savedRun.agentMsgId && msg.status === 'thinking'
                  ? {
                      ...msg,
                      status: 'done',
                      content: msg.content || 'Agent run finished or session timed out. Review your repository branches on GitHub.',
                    }
                  : msg
              )
            );
          }
          return;
        }

        const { data } = await res.json();
        if (!data) return;

        if (data.status === 'completed' || data.status === 'completed_verification_failed') {
          // Reconcile client state: run finished while mobile app was backgrounded
          setIsProcessing(false);
          setActiveToolStatus('');
          localStorage.removeItem('gocodar_active_run');
          if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('agent:processing', { detail: { active: false } }));
          }

          setMessages((prev) =>
            prev.map((msg) => {
              if (msg.id !== savedRun.agentMsgId) return msg;
              return {
                ...msg,
                status: 'done',
                content: data.completion_summary || msg.content || 'Completed in background.',
                mergeInfo:
                  savedRun.mode === 'build' && data.agent_branch && data.agent_branch !== data.base_branch
                    ? {
                        baseBranch: data.base_branch || 'main',
                        agentBranch: data.agent_branch,
                        status: 'pending',
                        filesChanged: data.files_written,
                      }
                    : msg.mergeInfo,
              };
            })
          );
          showToast('Caught up with background agent progress');
        } else if (data.status === 'failed') {
          setIsProcessing(false);
          setActiveToolStatus('');
          localStorage.removeItem('gocodar_active_run');
          if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('agent:processing', { detail: { active: false } }));
          }
          setMessages((prev) =>
            prev.map((msg) =>
              msg.id === savedRun.agentMsgId
                ? { ...msg, status: 'error', content: data.error_message || 'Agent run timed out in background.' }
                : msg
            )
          );
        } else if (isExpired && data.status === 'running') {
          // If still marked running after 2 minutes, the serverless container timed out
          setIsProcessing(false);
          setActiveToolStatus('');
          localStorage.removeItem('gocodar_active_run');
          if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('agent:processing', { detail: { active: false } }));
          }
          setMessages((prev) =>
            prev.map((msg) =>
              msg.id === savedRun.agentMsgId
                ? { ...msg, status: 'done', content: msg.content || 'Agent run completed within serverless limit.' }
                : msg
            )
          );
        }
      } catch (err) {
        console.warn('Wake-up reconciliation error:', err);
      }
    };

    document.addEventListener('visibilitychange', handleWakeUp);
    window.addEventListener('focus', handleWakeUp);
    return () => {
      document.removeEventListener('visibilitychange', handleWakeUp);
      window.removeEventListener('focus', handleWakeUp);
    };
  }, []);

  const handleInlineMerge = async (msgId: string, agentBranch: string, baseBranch: string) => {
    const token = user?.githubAccessToken;
    // A merge changes the user's branch on GitHub. It needs a live session and an explicit confirmation.
    if (!token) {
      showToast('GitHub session not available. Reconnect GitHub to merge.');
      return;
    }
    if (!window.confirm(`Merge ${agentBranch} into ${baseBranch} on GitHub? This changes ${baseBranch}.`)) return;
    try {
      showToast(`Merging ${agentBranch} into ${baseBranch}...`);
      const res = await fetch('/api/github/merge', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'x-github-token': token } : {}),
        },
        body: JSON.stringify({
          repo: user?.selectedRepo,
          base: baseBranch,
          head: agentBranch,
        }),
      });

      const json = await res.json();
      if (!res.ok || json.error) {
        throw new Error(json.error?.message || 'Merge failed');
      }

      setMessages((prev) =>
        prev.map((msg) =>
          msg.id === msgId && msg.mergeInfo
            ? { ...msg, mergeInfo: { ...msg.mergeInfo, status: 'merged' } }
            : msg
        )
      );
      showToast(`Successfully merged into ${baseBranch}!`);
    } catch (err: any) {
      showToast(`Merge failed: ${err.message || 'Check permissions'}`);
    }
  };

  // Discard deletes the agent branch on GitHub. The card only changes once GitHub confirms it.
  const handleInlineDiscard = async (msgId: string, agentBranch: string) => {
    if (!confirm(`Discard changes from branch ${agentBranch}? The branch will be deleted.`)) return;
    const repo = user?.selectedRepo;
    if (!repo || !user?.githubAccessToken) {
      showToast('Connect GitHub to discard this branch.');
      return;
    }
    try {
      const res = await fetch(
        `/api/github/branch?repo=${encodeURIComponent(repo)}&branch=${encodeURIComponent(agentBranch)}`,
        { method: 'DELETE', headers: { 'x-github-token': user.githubAccessToken } }
      );
      const json = await res.json().catch(() => null);
      if (!res.ok || json?.error) {
        throw new Error(json?.error?.message || 'Discard failed');
      }
      setMessages((prev) =>
        prev.map((msg) =>
          msg.id === msgId && msg.mergeInfo
            ? { ...msg, mergeInfo: { ...msg.mergeInfo, status: 'discarded' } }
            : msg
        )
      );
      showToast(`Discarded branch ${agentBranch}`);
    } catch (err: any) {
      showToast(`Discard failed: ${err.message || 'Check permissions'}`);
    }
  };

  const handleStopProcess = () => {
    // Stop the worker's run too (it halts at its next heartbeat), then stop watching it here.
    if (activeRunIdRef.current) void cancelRun(activeRunIdRef.current);
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    if (typeof window !== 'undefined') {
      localStorage.removeItem('gocodar_active_run');
    }
    setIsProcessing(false);
    setActiveToolStatus('');
    setActivePersona(null);
    setMessages((prev) => {
      // Remove the placeholder agent message and any partial messages
      const lastUserMsg = [...messages].reverse().find((m) => m.sender === 'user');
      if (lastUserMsg) {
        setInput(lastUserMsg.content.replace(/^\[Mode: (PLAN|BUILD)\]\n/, ''));
      }
      // Keep only up to the last user message
      let cutIndex = prev.length;
      for (let i = prev.length - 1; i >= 0; i--) {
        if (prev[i].sender === 'user') {
          cutIndex = i;
          break;
        }
      }
      const updated = prev.slice(0, cutIndex + 1); // +1 to keep the last user msg
      if (typeof window !== 'undefined') {
        localStorage.setItem('gocodar_chat_messages', JSON.stringify(updated));
      }
      return updated.length > 0 ? updated : prev;
    });
  };

  const handleRescindAction = () => {
    if (messages.length <= 1) return;

    const lastUserMsg = [...messages].reverse().find((m) => m.sender === 'user');
    if (lastUserMsg) {
      setInput(lastUserMsg.content.replace(/^\[Mode: (PLAN|BUILD)\]\n/, ''));
    }

    setMessages((prev) => {
      let cutIndex = prev.length;
      for (let i = prev.length - 1; i >= 0; i--) {
        if (prev[i].sender === 'user') {
          cutIndex = i;
          break;
        }
      }
      const updated = prev.slice(0, cutIndex);
      if (typeof window !== 'undefined') {
        localStorage.setItem('gocodar_chat_messages', JSON.stringify(updated));
      }
      return updated.length > 0 ? updated : prev;
    });
  };

  const handleClearHistory = () => {
    if (confirm('Reset conversation messages for this thread?')) {
      const initMsg: ChatMessage[] = [
        {
          id: Date.now().toString(),
          sender: 'agent',
          content: `Conversation reset. Connected to ${activeSession.provider || user?.aiProvider || 'OpenRouter'} using ${activeSession.model || user?.aiModel || DEFAULT_CLIENT_OPENROUTER_MODEL}. What would you like to build?`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ];
      setMessages(initMsg);
      showToast('Cleared conversation messages');
    }
  };

  const handleSend = async (overridePrompt?: string, options?: { approvedPlan?: AgentPlan }) => {
    const userPrompt = (overridePrompt || input).trim();
    if (!userPrompt || isProcessing) return;

    // Guard: the agent runs only on the user's own key. Show the remedy instead of a failed request.
    if (!user?.aiKeyConnected) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err_${Date.now()}`,
          sender: 'agent',
          content: '',
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          status: 'error',
          errorCode: 'NOT_CONNECTED',
        },
      ]);
      return;
    }

    // Only an approved plan lets the agent write. Every other message goes to the agent, which answers,
    // asks, or proposes a plan. The agent decides which one fits.
    const approvedPlan = options?.approvedPlan;

    // Alerts: ask once, on the first run, so the user hears about finished work and questions.
    if (
      typeof window !== 'undefined' &&
      'Notification' in window &&
      Notification.permission === 'default' &&
      !localStorage.getItem('gocodar_alerts_dismissed')
    ) {
      setShowAlertsPrompt(true);
    }

    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      sender: 'user',
      content: userPrompt,
      approvedPlan,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMsg]);
    if (!overridePrompt) setInput('');
    setIsProcessing(true);
    setActiveToolStatus('Initializing AI agent...');
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('agent:processing', { detail: { active: true } }));
    }

    const controller = new AbortController();
    abortControllerRef.current = controller;

    const agentMsgId = (Date.now() + 1).toString();
    const placeholderAgentMsg: ChatMessage = {
      id: agentMsgId,
      sender: 'agent',
      content: '',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      status: 'thinking',
      tools: [],
      // An approved plan shows its steps as they run.
      planSteps: approvedPlan?.steps.map((s, i) => ({ id: String(i + 1), description: s, status: 'pending' as const })),
    };

    setMessages((prev) => [...prev, placeholderAgentMsg]);

    const history = messages
      .filter((m) => m.sender === 'user' || m.sender === 'agent')
      .slice(-10)
      .map((m) => ({
        role: m.sender === 'user' ? 'user' : 'assistant',
        content: m.content,
      }));

    history.push({ role: 'user', content: userPrompt });

    let streamFailed = false;
    try {
      const aiKey = retrieveAiKey();

      const queuedRunId = await startRun(
        {
messages: history,
          approvedPlan,
          provider: activeSession.provider || user?.aiProvider || 'openrouter',
          model: activeSession.model || user?.aiModel || DEFAULT_CLIENT_OPENROUTER_MODEL,
          apiKey: aiKey || '',
          repo: user?.selectedRepo,
          branch: user?.selectedBranch || 'main',
          githubToken: user?.githubAccessToken,
        },
        controller.signal
      );
      activeRunIdRef.current = queuedRunId;

      for await (const event of streamRunEvents(queuedRunId, controller.signal)) {
          try {
            if (event.type === 'start') {
              setActiveToolStatus('Agent initialized.');
            } else if (event.type === 'skill_persona') {
              const personaData = { title: event.title, icon: event.icon };
              setActivePersona(personaData);

              setMessages((prev) =>
                prev.map((msg) => {
                  if (msg.id !== agentMsgId) return msg;
                  return { ...msg, persona: personaData };
                })
              );
            } else if (event.type === 'tool_call') {
              const statusText = `Executing ${event.tool}${event.args?.path ? `: ${event.args.path}` : ''}...`;
              setActiveToolStatus(statusText);
              pendingToolCallsRef.current[event.id] = { tool: event.tool, args: event.args || {} };
              if (typeof window !== 'undefined') {
                window.dispatchEvent(new CustomEvent('agent:tool_start', {
                  detail: { tool: event.tool, args: event.args, id: event.id }
                }));
              }

              setMessages((prev) =>
                prev.map((msg) => {
                  if (msg.id !== agentMsgId) return msg;
                  const tools = msg.tools || [];
                  return {
                    ...msg,
                    tools: [
                      ...tools,
                      {
                        id: event.id,
                        tool: event.tool,
                        args: event.args,
                        status: 'running',
                      },
                    ],
                  };
                })
              );
            } else if (event.type === 'tool_result') {
              setActiveToolStatus(`Completed ${event.tool}`);
              const pending = pendingToolCallsRef.current[event.id];
              // A committed batch is the unit the Live diff panel shows. Writes are staged until their commit lands.
              if (event.tool === 'atomic_commit' && event.commitSha && typeof window !== 'undefined') {
                window.dispatchEvent(new CustomEvent('agent:commit', {
                  detail: {
                    sha: event.commitSha,
                    files: Array.isArray(event.files) ? event.files : [],
                    branch: event.branch || '',
                    timestamp: Date.now(),
                  },
                }));
              }
              if (pending) delete pendingToolCallsRef.current[event.id];

              setMessages((prev) =>
                prev.map((msg) => {
                  // If worker completed a task, mark matching/current plan step as completed
                  let updatedPlanSteps = msg.planSteps;
                  if (event.tool === 'worker_ai' && msg.planSteps && msg.planSteps.length > 0) {
                    const firstIncomplete = msg.planSteps.findIndex(s => s.status !== 'completed');
                    if (firstIncomplete >= 0) {
                      updatedPlanSteps = msg.planSteps.map((s, idx) =>
                        idx === firstIncomplete ? { ...s, status: 'completed' as const } : s
                      );
                    }
                  }

                  if (msg.id !== agentMsgId && !updatedPlanSteps) return msg;
                  const tools = (msg.tools || []).map((t) =>
                    t.id === event.id ? { ...t, status: 'done' as const, result: event.result } : t
                  );
                  return { ...msg, tools: msg.id === agentMsgId ? tools : msg.tools, planSteps: updatedPlanSteps || msg.planSteps };
                })
              );
            } else if (event.type === 'tool_error') {
              setActiveToolStatus(`Error in ${event.tool}`);

              setMessages((prev) =>
                prev.map((msg) => {
                  if (msg.id !== agentMsgId) return msg;
                  const tools = (msg.tools || []).map((t) =>
                    t.id === event.id ? { ...t, status: 'error' as const, error: event.error } : t
                  );
                  return { ...msg, tools };
                })
              );
            } else if (event.type === 'chunk') {
              const cleanChunk = cleanOutput(event.content || '');
              setMessages((prev) =>
                prev.map((msg) => {
                  if (msg.id !== agentMsgId) return msg;
                  return {
                    ...msg,
                    content: msg.content + cleanChunk,
                    status: 'thinking',
                  };
                })
              );
            } else if (event.type === 'task_started') {
              const taskIdx = (event.taskIndex || 1) - 1;
              setActiveToolStatus(`Working on Task ${event.taskIndex} of ${event.totalTasks}: ${event.task}`);

              setMessages((prev) =>
                prev.map((msg) => {
                  if (!msg.planSteps || msg.planSteps.length === 0) return msg;
                  const updated = msg.planSteps.map((step, idx) => {
                    if (idx === taskIdx) return { ...step, status: 'in_progress' as const };
                    if (idx < taskIdx) return { ...step, status: 'completed' as const };
                    return step;
                  });
                  return { ...msg, planSteps: updated };
                })
              );
            } else if (event.type === 'task_completed') {
              const taskIdx = (event.taskIndex || 1) - 1;
              setActiveToolStatus(`Completed Task ${event.taskIndex} of ${event.totalTasks}`);

              setMessages((prev) =>
                prev.map((msg) => {
                  if (!msg.planSteps || msg.planSteps.length === 0) return msg;
                  const updated = msg.planSteps.map((step, idx) => {
                    if (idx <= taskIdx) return { ...step, status: 'completed' as const };
                    return step;
                  });
                  return { ...msg, planSteps: updated };
                })
              );
            } else if (event.type === 'plan_ready') {
              // The agent proposed changes. The plan card waits for approval; nothing is written yet.
              const plan = event.plan as AgentPlan | undefined;
              setActiveToolStatus('Plan ready for your review');
              setMessages((prev) =>
                prev.map((msg) => (msg.id === agentMsgId && plan ? { ...msg, plan, planApproved: false } : msg))
              );
            } else if (event.type === 'needs_input') {
              // The agent paused to ask a question. Stop the live indicator and show the question.
              setIsProcessing(false);
              setActiveToolStatus('');
              setActivePersona(null);
              localStorage.removeItem('gocodar_active_run');
              if (typeof window !== 'undefined') {
                window.dispatchEvent(new CustomEvent('agent:processing', { detail: { active: false } }));
              }
              setMessages((prev) =>
                prev.map((msg) =>
                  msg.id === agentMsgId
                    ? {
                        ...msg,
                        status: 'needs_input',
                        content: String(event.question || 'The agent needs more information.'),
                      }
                    : msg
                )
              );
            } else if (event.type === 'done') {
              setActiveToolStatus('');
              if (typeof window !== 'undefined') {
                localStorage.removeItem('gocodar_active_run');
              }

              setMessages((prev) =>
                prev.map((msg) => {
                  if (msg.id !== agentMsgId) return msg;

                  return {
                    ...msg,
                    status: 'done',
                    ...(activePersona ? { persona: activePersona } : {}),
                    mergeInfo: event.mergeData
                      ? {
                          baseBranch: event.mergeData.baseBranch,
                          agentBranch: event.mergeData.agentBranch,
                          status: 'pending',
                          filesChanged: event.mergeData.filesChanged,
                          additions: event.mergeData.additions,
                          deletions: event.mergeData.deletions,
                        }
                      : msg.mergeInfo,
                  };
                })
              );
            } else if (event.type === 'run_info') {
              activeRunIdRef.current = event.run_log_id || null;
              if (event.agent_branch) setActiveToolStatus(`Working on branch ${event.agent_branch}`);
              if (typeof window !== 'undefined' && event.run_log_id) {
                localStorage.setItem(
                  'gocodar_active_run',
                  JSON.stringify({
                    runId: event.run_log_id,
                    agentMsgId,
                    startTime: Date.now(),
                  })
                );
              }
            } else if (event.type === 'execution_queued') {
              verificationQueuedRef.current = true;
              setActiveToolStatus('Build verification queued (running in background)...');
            } else if (event.type === 'turn_limit_reached') {
              setActiveToolStatus('');
              if (typeof window !== 'undefined') {
                localStorage.removeItem('gocodar_active_run');
              }
              setMessages((prev) =>
                prev.map((msg) => {
                  if (msg.id !== agentMsgId) return msg;
                  return {
                    ...msg,
                    status: 'done',
                    turnLimitReached: true,
                    suggestedPrompt: event.suggestedPrompt,
                    resumePlan: Array.isArray(event.pendingTasks) && event.pendingTasks.length > 0
                      ? { title: 'Continue the approved plan', summary: '', steps: event.pendingTasks, files: [], verification: [] }
                      : undefined,
                    rounds: event.rounds,
                  };
                })
              );
            } else if (event.type === 'run_incomplete') {
              // Planned steps were left before a failure or pause. Kept on the message; shown with the card.
              const remaining = Array.isArray(event.remaining) ? event.remaining.map(String).filter(Boolean) : [];
              setMessages((prev) =>
                prev.map((msg) => {
                  if (msg.id !== agentMsgId) return msg;
                  return {
                    ...msg,
                    failure: msg.failure
                      ? { ...msg.failure, remaining }
                      : { code: 'RUN_INCOMPLETE', remaining },
                  };
                })
              );
            } else if (event.type === 'error' || event.type === 'run_failed') {
              const errStr = String(event.error ?? event.message ?? '');
              if (errStr.toLowerCase().includes('turn limit reached') || errStr.toLowerCase().includes('max rounds')) {
                setActiveToolStatus('');
                if (typeof window !== 'undefined') {
                  localStorage.removeItem('gocodar_active_run');
                }
                setMessages((prev) =>
                  prev.map((msg) => {
                    if (msg.id !== agentMsgId) return msg;
                    return {
                      ...msg,
                      status: 'done',
                      turnLimitReached: true,
                      rounds: 18,
                    };
                  })
                );
                break;
              }

              streamFailed = true;
              setActiveToolStatus('');
              const isNotConnected = event.code === 'NOT_CONNECTED';
              setMessages((prev) =>
                prev.map((msg) => {
                  if (msg.id !== agentMsgId) return msg;
                  // No key connected keeps its own card (remedy: connect a key). Every other failure uses a FailureCard;
                  // the raw text goes to its technical details, not the message body.
                  if (isNotConnected) {
                    return {
                      ...msg,
                      content: msg.content ? `${msg.content}\n\n[Error]: ${cleanOutput(errStr)}` : cleanOutput(errStr || 'Agent stream error'),
                      status: 'error',
                      errorCode: 'NOT_CONNECTED',
                    };
                  }
                  return {
                    ...msg,
                    status: 'error',
                    failure: failureFromEvent(event.code, errStr, msg.failure?.remaining),
                  };
                })
              );
              break;
            }
          } catch (e: any) {
            if (e.message && e.message !== 'Unexpected end of JSON input') {
              console.error('SSE parse error:', e);
            }
          }
        if (streamFailed) break;
      }
    } catch (err: any) {
      streamFailed = true;
      if (err.name === 'AbortError') return;

      // Network or start-up failure. The API error code (when present) wins; otherwise the text is classified.
      const detail = String(err?.message || 'Unable to reach the agent service.');
      setMessages((prev) =>
        prev.map((msg) => {
          if (msg.id !== agentMsgId) return msg;
          return {
            ...msg,
            status: 'error',
            failure: failureFromEvent(err?.code, detail, msg.failure?.remaining),
          };
        })
      );
    } finally {
      // Kick the background verification worker once (harmless no-op when a
      // dedicated worker or cron is deployed), then poll for its result.
      if (verificationQueuedRef.current && activeRunIdRef.current) {
        startVerificationPolling();
        verificationQueuedRef.current = false;
      }
      // Send notification if app is in background/minimized or permission is granted
      if (!streamFailed) {
        const isHidden = typeof document !== 'undefined' && document.hidden;
        const notifTitle = approvedPlan ? 'Build Completed' : 'GoCodar AI replied';
        const notifBody = approvedPlan
          ? 'GoCodar AI finished executing and committing changes.'
          : 'GoCodar AI has an answer, a question, or a plan for you to review.';
        
        // Always trigger notification if window is minimized/hidden, or if push is enabled
        try {
          sendLocalNotification(notifTitle, notifBody, '/app');
        } catch (e) {
          console.warn('Failed to send local notification:', e);
        }
      }

      setIsProcessing(false);
      setActiveToolStatus('');
      abortControllerRef.current = null;
      pendingToolCallsRef.current = {};
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('agent:processing', { detail: { active: false } }));
      }
    }
  };

  // Re-send the last user message. Same behavior as the retry on the generic error card.
  const retryLastMessage = () => {
    const lastUserMsg = [...messages].reverse().find((msg) => msg.sender === 'user');
    if (lastUserMsg) handleSend(lastUserMsg.content, { approvedPlan: lastUserMsg.approvedPlan });
  };

  const openSettingsTab = () => window.dispatchEvent(new CustomEvent('switch-tab', { detail: { tab: 'settings' } }));

  const renderFailureCard = (failure: NonNullable<ChatMessage['failure']>) => (
    <FailureCard
      info={failureInfo(failure.code)}
      detail={failure.detail}
      remaining={failure.remaining}
      onRetry={retryLastMessage}
      onSwitchModel={() => setIsModelPickerOpen(true)}
      onOpenSettings={openSettingsTab}
      installUrl={GITHUB_APP_INSTALL_URL}
    />
  );

  // What the next reply means, so the composer can say it. Derived from the latest agent message.
  const latestAgent = [...messages].reverse().find((m) => m.sender === 'agent');
  const awaitingAnswer = latestAgent?.status === 'needs_input';
  const awaitingPlanDecision = Boolean(latestAgent?.plan && !latestAgent.planApproved);
  const runningStep = latestAgent?.planSteps?.findIndex((s: PlanStep) => s.status === 'in_progress') ?? -1;
  const stepCount = latestAgent?.planSteps?.length ?? 0;
  const composerHint = awaitingAnswer
    ? 'Reply to answer the question.'
    : awaitingPlanDecision
      ? 'Reply to revise the plan, or approve it above.'
      : isProcessing
        ? runningStep >= 0 && stepCount > 0
          ? `Working on step ${runningStep + 1} of ${stepCount}.`
          : 'Working…'
        : 'Ask a question, or describe a change…';

  return (
    <div className="flex flex-col h-full bg-canvas text-ink font-sans selection:bg-action/20 relative">
      {/* Toast Feedback Notification */}
      {toastText && (
        <div className="absolute top-14 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-card border border-hairline text-ink text-xs flex items-center gap-2">
          <span className="w-1.5 h-1.5 rounded-full bg-action animate-ping" />
          <span>{toastText}</span>
        </div>
      )}

      {/* Header Bar - frosted Apple nav bar */}
      <div className="frosted px-4 py-2.5 border-b border-hairline flex flex-wrap items-center justify-between gap-2.5 text-xs text-ink">
        {/* Left: Sessions & Thread Management (segmented pill) */}
        <div className="flex items-center gap-1 rounded-full bg-parchment p-1">
          <button
            onClick={() => setIsSessionsDrawerOpen(true)}
            className="px-3 py-1.5 rounded-full bg-transparent hover:bg-canvas text-ink text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
            title="View conversation history & sessions"
          >
            <svg className="w-3.5 h-3.5 text-action" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
            </svg>
            <span className="font-semibold">Threads</span>
            <span className="px-1.5 py-0.5 rounded-full bg-canvas text-ink-muted text-xs">
              {sessions.length}
            </span>
          </button>

          <button
            onClick={handleNewSession}
            className="px-2.5 py-1.5 rounded-full bg-transparent hover:bg-canvas text-ink-soft hover:text-ink text-xs font-semibold flex items-center gap-1 transition cursor-pointer"
            title="Start new conversation"
          >
            <svg className="w-3.5 h-3.5 text-action" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            <span className="hidden sm:inline">New chat</span>
          </button>
        </div>

        {/* Right: Real-time Model Quick Switcher & Action controls */}
        <div className="flex items-center gap-1.5">
          {/* Interactive Model Quick Switcher Dropdown */}
          <button
            onClick={() => setIsModelPickerOpen(true)}
            className="px-3 py-1.5 rounded-full bg-parchment hover:bg-surface border border-hairline text-ink text-xs flex items-center gap-1.5 transition cursor-pointer group"
            title="Click to switch AI model in real time"
          >
            <span className="w-2 h-2 rounded-full bg-action animate-pulse shrink-0" />
            <span className="text-ink-muted hidden md:inline">Model</span>
            <span className="font-semibold text-ink max-w-[110px] sm:max-w-[150px] truncate">
              {(activeSession.model || user?.aiModel || DEFAULT_CLIENT_OPENROUTER_MODEL).split('/').pop()?.split(':')[0]}
            </span>
            <svg className="w-3 h-3 text-ink-muted group-hover:text-ink transition shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </button>

          <button
            onClick={handleRescindAction}
            disabled={messages.length <= 1 || isProcessing}
            className="p-1.5 rounded-full bg-parchment hover:bg-surface disabled:opacity-30 text-ink-soft hover:text-ink transition"
            title="Rescind last action"
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" />
            </svg>
          </button>

          <button
            onClick={handleClearHistory}
            className="p-1.5 rounded-full bg-parchment hover:bg-surface text-ink-muted hover:text-ink transition"
            title="Reset conversation messages"
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
          </button>
        </div>
      </div>

      {/* Messages Stream Body - with Lenis prevent attribute and GSAP ref */}
      <div ref={messageContainerRef} className="flex-1 overflow-y-auto bg-canvas p-4 sm:p-6 space-y-5" data-lenis-prevent>
        {messages.map((m) => {
          // Render inline system notice (e.g. model switched)
          if (m.isSystemNotice) {
            return (
              <div key={m.id} className="chat-message-item w-full flex justify-center my-1.5">
                <div className="px-3 py-1 rounded-full bg-parchment text-ink-muted text-xs flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-action animate-pulse" />
                  <span>{m.content}</span>
                </div>
              </div>
            );
          }

          // If turnLimitReached, render Turn Budget Checkpoint Card with 1-tap Continue action
          if (m.turnLimitReached || (m.status === 'error' && m.content?.toLowerCase().includes('turn limit reached'))) {
            return (
              <div key={m.id} className="chat-message-item w-full max-w-xl self-start">
                <div className="p-4 sm:p-5 rounded-lg bg-card border border-hairline space-y-3">
                  <div className="flex items-start gap-2.5">
                    <div className="w-7 h-7 rounded-full bg-action/10 flex items-center justify-center text-action shrink-0 mt-0.5">
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                      </svg>
                    </div>
                    <div>
                      <h4 className="text-sm font-semibold text-ink">
                        Turn limit reached ({m.rounds || 18} turns)
                      </h4>
                      <p className="text-xs text-ink-soft leading-relaxed mt-0.5">
                        The agent paused at its turn limit. Progress and context are saved. Continue the plan when you are ready.
                      </p>
                    </div>
                  </div>

                  {m.resumePlan && (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        onClick={() => handleSend(m.suggestedPrompt || 'Continue the approved plan.', { approvedPlan: m.resumePlan })}
                        disabled={isProcessing}
                        className="py-[11px] px-[22px] rounded-full bg-action text-on-action hover:bg-action-focus font-normal text-sm transition flex items-center gap-2 cursor-pointer disabled:opacity-50"
                      >
                        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
                        </svg>
                        Continue the plan
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          }

          // Run failure: the engine's code (or the classified text) picks the copy; raw text stays in details.
          if (m.status === 'error' && m.failure) {
            return (
              <div key={m.id} className="chat-message-item w-full max-w-xl self-start space-y-3">
                {m.content && <div className="text-sm text-ink leading-relaxed whitespace-pre-wrap">{m.content}</div>}
                {renderFailureCard(m.failure)}
              </div>
            );
          }

          // Render Together.ai Error Card when message failed
          if (m.status === 'error') {
            // Map to a known error (explicit code, or classified from the message) so the user gets a remedy.
            const err = describeUiError(m.errorCode ?? classifyErrorText(m.content || ''));
            const needsKey = err.code === 'NOT_CONNECTED' || err.code === 'PROVIDER_AUTH_ERROR';
            const canRetry = err.actions.includes('retry');
            const canSwitchModel = err.actions.includes('switch_model');
            const rawDetails = [m.content, ...(m.tools?.map((t: ToolActivity) => `${t.tool}: ${t.status} ${t.error || ''}`) ?? [])]
              .filter(Boolean)
              .join('\n');
            return (
              <div key={m.id} className="chat-message-item w-full max-w-xl self-start">
                <ErrorState
                  title={err.title}
                  message={err.message}
                  remedy={err.remedy}
                  footnote="Your main branch was not changed. Agent work stays on its own branch."
                  diagnostics={rawDetails || undefined}
                  actionLabel={needsKey ? 'Open settings' : 'Retry'}
                  onRetry={
                    needsKey
                      ? () => window.dispatchEvent(new CustomEvent('switch-tab', { detail: { tab: 'settings' } }))
                      : canRetry
                      ? () => {
                          const lastUserMsg = [...messages].reverse().find((msg) => msg.sender === 'user');
                          if (lastUserMsg) handleSend(lastUserMsg.content, { approvedPlan: lastUserMsg.approvedPlan });
                        }
                      : undefined
                  }
                  secondaryLabel={canSwitchModel ? 'Switch model' : undefined}
                  onSecondary={canSwitchModel ? () => setIsModelPickerOpen(true) : undefined}
                  onDismiss={() => {
                    setMessages((prev) => prev.filter((msg) => msg.id !== m.id));
                  }}
                />
              </div>
            );
          }

          // Render Skeleton Loader while model is actively thinking without content
          if (m.status === 'thinking' && !m.content) {
            return (
              <div key={m.id} className="chat-message-item w-full">
                <MessageSkeleton />
              </div>
            );
          }

          return (
            <div
              key={m.id}
              className={`chat-message-item flex flex-col ${m.sender === 'user' ? 'items-end' : 'items-start'}`}
            >
              {/* Message Meta & Copy Button */}
              <div className="flex items-center gap-2 mb-1 text-xs text-ink-muted">
                <span>{m.sender === 'user' ? 'You' : 'GoCodar AI'}</span>
                <span>•</span>
                <span>{m.timestamp}</span>
                <button
                  onClick={() => handleCopyText(m.id, m.content)}
                  className="ml-1 p-0.5 text-ink-muted hover:text-ink transition flex items-center gap-1"
                  title="Copy text"
                >
                  {copiedMsgId === m.id ? (
                    <span className="text-success text-xs">Copied</span>
                  ) : (
                    <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                    </svg>
                  )}
                </button>
              </div>

              {/* Message Card */}
              <div
                onTouchStart={() => handleTouchStart(m.id, m.content)}
                onTouchEnd={handleTouchEnd}
                onMouseDown={() => handleTouchStart(m.id, m.content)}
                onMouseUp={handleTouchEnd}
                className={`max-w-[90%] sm:max-w-[80%] text-sm leading-relaxed select-text cursor-pointer relative group ${
                  m.sender === 'user'
                    ? 'px-4 py-3 rounded-lg bg-parchment text-ink'
                    : m.status === 'stopped'
                    ? 'text-ink-soft'
                    : 'text-ink'
                }`}
              >
                {/* Active Skill Persona Badge */}
                {m.persona && (
                  <div className="mb-2 flex items-center gap-1.5">
                    <span className="text-xs px-2.5 py-1 rounded-full bg-parchment text-action font-semibold flex items-center gap-1">
                      <span className="text-base">{m.persona.icon}</span>
                      <span>{m.persona.title}</span>
                    </span>
                  </div>
                )}

                {/* Status line: the run happens in the background. The full log opens on tap. */}
                {m.sender === 'agent' && (m.status === 'thinking' || (m.tools && m.tools.length > 0)) && (
                  <div className="mb-2 flex items-center justify-between gap-2 text-xs text-ink-muted">
                    <span className="truncate flex items-center gap-2 min-w-0">
                      {m.status === 'thinking' && (
                        <svg className="w-3 h-3 animate-spin text-action shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                        </svg>
                      )}
                      <span className="truncate">
                        {m.status === 'thinking'
                          ? activeToolStatus || 'Working in the background'
                          : `Finished${m.tools && m.tools.length ? ` · ${m.tools.length} steps` : ''}`}
                      </span>
                    </span>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleLog(m.id);
                      }}
                      className="shrink-0 px-2.5 py-1 rounded-full border border-action text-action bg-transparent text-xs transition"
                    >
                      {openLogIds.has(m.id) ? 'Hide log' : 'Show log'}
                    </button>
                  </div>
                )}

                {/* Tool Activity Timeline (part of the log) */}
                {openLogIds.has(m.id) && m.tools && m.tools.length > 0 && (
                  <div className="mb-3 space-y-2 p-3 rounded-lg bg-card border border-hairline text-xs">
                    <div className="text-ink-muted font-semibold mb-1">
                      Agent steps
                    </div>
                    {m.tools.map((t: ToolActivity) => (
                      <div key={t.id} className="flex items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2 truncate">
                          {t.status === 'running' && (
                            <svg className="w-3 h-3 animate-spin text-action shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                            </svg>
                          )}
                          {t.status === 'done' && (
                            <svg className="w-3 h-3 text-success shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                            </svg>
                          )}
                          {t.status === 'error' && (
                            <svg className="w-3 h-3 text-danger shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
                            </svg>
                          )}
                          <span className="font-mono font-semibold text-ink">{t.tool}</span>
                          {t.args?.path && <span className="font-mono text-ink-muted truncate">{t.args.path}</span>}
                          {t.args?.query && <span className="text-ink-muted truncate">&ldquo;{t.args.query}&rdquo;</span>}
                        </div>
                        <span className={`text-xs px-2 py-0.5 rounded-full bg-parchment shrink-0 ${t.status === 'done' ? 'text-success' : t.status === 'error' ? 'text-danger' : 'text-action animate-pulse'}`}>
                          {t.status}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Main Content: the result, or the question when the agent is waiting for an answer */}
                {(m.sender === 'user' || m.status !== 'thinking' || openLogIds.has(m.id)) && (
                  <div className="whitespace-pre-wrap">
                    {m.content}
                  </div>
                )}
                {m.status === 'needs_input' && (
                  <div className="mt-2 text-xs font-semibold text-action">
                    Waiting for your answer. Reply below.
                  </div>
                )}

                {/* Partial run: planned steps were left (e.g. the run paused). Errors are shown by the error card above. */}
                {m.failure && m.status !== 'error' && <div className="mt-3">{renderFailureCard(m.failure)}</div>}

                {/* Proposed plan: waiting for approval. Nothing is written until the user approves. */}
                {m.plan && (
                  <div className="mt-4 p-4 rounded-lg bg-card border border-hairline flex flex-col gap-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-sm font-semibold text-ink flex items-center gap-1.5">
                        <svg className="w-4 h-4 text-action" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
                        </svg>
                        Proposed plan
                      </div>
                      {m.planApproved && (
                        <span className="text-xs px-2.5 py-0.5 rounded-full bg-parchment text-success">
                          Approved
                        </span>
                      )}
                    </div>

                    <div className="p-3 rounded-lg bg-parchment flex flex-col gap-3">
                      <div>
                        <div className="text-sm text-ink font-semibold">{m.plan.title}</div>
                        {m.plan.summary && <p className="text-xs text-ink-soft mt-1 leading-relaxed">{m.plan.summary}</p>}
                      </div>

                      <ol className="space-y-2 text-xs text-ink-soft list-decimal pl-5 marker:text-ink-muted marker:font-semibold">
                        {m.plan.steps.map((step: string, sIdx: number) => (
                          <li key={sIdx} className="leading-snug">{step}</li>
                        ))}
                      </ol>

                      {m.plan.files.length > 0 && (
                        <div className="flex flex-col gap-1">
                          <div className="text-xs font-semibold text-ink-muted">Files</div>
                          <ul className="flex flex-col gap-0.5">
                            {m.plan.files.map((f: string, fIdx: number) => (
                              <li key={fIdx} className="font-mono text-xs text-ink-soft break-all">{f}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {m.plan.verification.length > 0 && (
                        <div className="flex flex-col gap-1">
                          <div className="text-xs font-semibold text-ink-muted">Verification</div>
                          <ul className="list-disc pl-5 text-xs text-ink-soft">
                            {m.plan.verification.map((v: string, vIdx: number) => (
                              <li key={vIdx}>{v}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>

                    {!m.planApproved && (
                      <>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            // Approval starts a run that writes to GitHub. It needs a live GitHub session.
                            if (isProcessing || !m.plan) return;
                            if (!user?.githubAccessToken) {
                              showToast('GitHub session not available. Reconnect GitHub to run this plan.');
                              return;
                            }
                            if (!window.confirm(`Run this plan and commit changes to ${user?.selectedBranch || 'main'}'s agent branch?`)) return;
                            setMessages((prev) =>
                              prev.map((msg) => (msg.id === m.id ? { ...msg, planApproved: true } : msg))
                            );
                            handleSend('Approved. Implement the plan.', { approvedPlan: m.plan });
                          }}
                          disabled={isProcessing}
                          className="w-full py-[11px] px-[22px] rounded-full bg-action text-on-action hover:bg-action-focus font-normal text-sm transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                        >
                          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                          </svg>
                          Approve and run plan
                        </button>
                        <p className="text-xs text-ink-muted">Or reply below with changes to revise the plan.</p>
                      </>
                    )}
                  </div>
                )}

                {/* Execution progress for an approved plan */}
                {m.planSteps && m.planSteps.length > 0 && (
                  <div className="mt-4 p-4 rounded-lg bg-card border border-hairline flex flex-col gap-3">
                    <div className="flex items-center justify-between">
                      <div className="text-sm font-semibold text-ink flex items-center gap-1.5">
                        <svg className="w-4 h-4 text-action" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
                        </svg>
                        Progress ({m.planSteps.length} steps)
                      </div>
                      {m.planApproved && (
                        <span className="text-xs px-2.5 py-0.5 rounded-full bg-parchment text-action">
                          Approved, running
                        </span>
                      )}
                    </div>

                    <div className="space-y-1 p-2 rounded-lg bg-parchment">
                      {m.planSteps.map((step: PlanStep, sIdx: number) => (
                        <div key={step.id || sIdx} className="flex items-start gap-2 text-xs py-1.5 px-2 rounded-md hover:bg-canvas transition">
                          <span className="text-ink-muted font-semibold shrink-0">{sIdx + 1}.</span>
                          <span className="text-ink-soft leading-snug flex-1">{step.description}</span>
                          <span className="shrink-0">
                            {step.status === 'completed' ? (
                              <span className="text-xs px-2 py-0.5 rounded-full bg-canvas text-success">Done</span>
                            ) : step.status === 'in_progress' ? (
                              <span className="text-xs px-2 py-0.5 rounded-full bg-canvas text-action animate-pulse">Running</span>
                            ) : (
                              <span className="text-xs px-2 py-0.5 rounded-full bg-canvas text-ink-muted">Pending</span>
                            )}
                          </span>
                        </div>
                      ))}
                    </div>

                  </div>
                )}

                {/* Inline Diff & 1-Tap Merge Card */}
                {m.mergeInfo && (
                  <div className={`mt-3 p-4 rounded-lg bg-card border transition ${
                    m.mergeInfo.status === 'merged'
                      ? 'border-success'
                      : m.mergeInfo.status === 'discarded'
                      ? 'border-hairline opacity-75'
                      : 'border-action'
                  }`}>
                    <div className="flex items-center justify-between gap-2 text-xs mb-2">
                      <div className="font-semibold flex items-center gap-1.5">
                        {m.mergeInfo.status === 'merged' ? (
                          <span className="text-success flex items-center gap-1">
                            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                            </svg>
                            Changes merged
                          </span>
                        ) : m.mergeInfo.status === 'discarded' ? (
                          <span className="text-ink-muted flex items-center gap-1">
                            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                            </svg>
                            Changes discarded
                          </span>
                        ) : (
                          <span className="text-action flex items-center gap-1">
                            <svg className="w-3.5 h-3.5 animate-pulse" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
                            </svg>
                            Ready to merge
                          </span>
                        )}
                      </div>
                      <span className="text-ink-muted font-mono text-xs truncate max-w-[160px]" title={`${m.mergeInfo.agentBranch} ➔ ${m.mergeInfo.baseBranch}`}>
                        {m.mergeInfo.agentBranch} ➔ {m.mergeInfo.baseBranch}
                      </span>
                    </div>

                    {/* Diff Stats Chips */}
                    <div className="flex items-center gap-2 text-xs mb-3">
                      {typeof m.mergeInfo.filesChanged === 'number' && (
                        <span className="px-2.5 py-0.5 rounded-full bg-parchment text-ink-soft">
                          {m.mergeInfo.filesChanged} {m.mergeInfo.filesChanged === 1 ? 'file' : 'files'}
                        </span>
                      )}
                      {typeof m.mergeInfo.additions === 'number' && m.mergeInfo.additions > 0 && (
                        <span className="px-2.5 py-0.5 rounded-full bg-parchment text-success">
                          +{m.mergeInfo.additions}
                        </span>
                      )}
                      {typeof m.mergeInfo.deletions === 'number' && m.mergeInfo.deletions > 0 && (
                        <span className="px-2.5 py-0.5 rounded-full bg-parchment text-ink-muted">
                          -{m.mergeInfo.deletions}
                        </span>
                      )}
                    </div>

                    {/* 1-Tap Action Buttons */}
                    {m.mergeInfo.status === 'pending' && user?.selectedRepo && (
                  <a
                    href={`https://github.com/${user.selectedRepo}/compare/${m.mergeInfo.baseBranch}...${m.mergeInfo.agentBranch}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="mb-2 block text-center py-[11px] px-[22px] rounded-full border border-action text-action bg-transparent text-sm transition"
                  >
                    View diff on GitHub
                  </a>
                )}
                {m.mergeInfo.status === 'pending' && (
                      <div className="flex items-center gap-2 pt-1">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleInlineMerge(m.id, m.mergeInfo!.agentBranch, m.mergeInfo!.baseBranch);
                          }}
                          className="flex-1 py-[11px] px-[22px] rounded-full bg-action text-on-action hover:bg-action-focus font-normal text-sm transition flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                          </svg>
                          Approve and merge
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            window.dispatchEvent(new CustomEvent('switch-tab', { detail: { tab: 'git' } }));
                          }}
                          className="py-[11px] px-[22px] rounded-full border border-action text-action bg-transparent text-sm transition cursor-pointer"
                        >
                          Review changes
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleInlineDiscard(m.id, m.mergeInfo!.agentBranch);
                          }}
                          className="py-[11px] px-[22px] rounded-full border border-hairline bg-transparent text-ink-soft hover:text-ink text-sm transition cursor-pointer"
                        >
                          Discard
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {/* Empty State with Prompt Starters when only welcome message exists */}
        {messages.length <= 1 && (
          <div className="my-6">
            <EmptyState
              eyebrow="Ready"
              title="What would you like to do?"
              description="Ask about the code, review the last run, or propose a change. Changes always come back as a plan for your approval first."
              suggestions={[
                {
                  label: 'Explain the project',
                  prompt: 'Explain how this project is structured and where the main logic lives.',
                },
                {
                  label: 'Review the last run',
                  prompt: 'Summarize what the last agent run changed and whether it looks safe to merge.',
                },
                {
                  label: 'Propose a small change',
                  prompt: 'Propose one small, low-risk improvement to this project. Show me the plan before writing anything.',
                },
              ]}
              onSelectSuggestion={(prompt) => {
                handleSend(prompt);
              }}
            />
          </div>
        )}

        {/* Alerts: offered once, on the first run. Without it, finished work and questions are easy to miss. */}
        {showAlertsPrompt && (
          <div className="rounded-lg bg-card border border-hairline p-3 flex items-center justify-between gap-3 text-xs">
            <span className="text-ink-soft">Turn on alerts to hear when the agent finishes or needs your answer.</span>
            <div className="flex gap-2 shrink-0">
              <button
                onClick={async () => {
                  const ok = await subscribeToPushNotifications();
                  setShowAlertsPrompt(false);
                  showToast(ok ? 'Alerts are on' : 'Alerts are not enabled on this device');
                }}
                className="px-4 py-1.5 rounded-full bg-action text-on-action hover:bg-action-focus font-normal text-xs transition"
              >
                Turn on
              </button>
              <button
                onClick={() => {
                  localStorage.setItem('gocodar_alerts_dismissed', '1');
                  setShowAlertsPrompt(false);
                }}
                className="px-4 py-1.5 rounded-full text-ink-muted hover:text-ink text-xs transition"
              >
                Not now
              </button>
            </div>
          </div>
        )}

        {/* Live Processing Indicator with Persona Banner */}
        {isProcessing && (
          <div className="rounded-lg bg-card border border-hairline overflow-hidden">
            {/* Progress bar */}
            <div className="h-0.5 bg-parchment relative overflow-hidden">
              <div className="absolute inset-y-0 w-1/3 bg-action animate-scan-bar" />
            </div>

            <div className="p-4 space-y-3">
              {/* Persona badge with bouncing dots */}
              {activePersona && (
                <div className="flex items-center gap-2.5 px-3 py-2 rounded-full bg-parchment text-action text-xs font-semibold">
                  <span className="text-base leading-none">{activePersona.icon}</span>
                  <span>{activePersona.title}</span>
                  <span className="flex items-center gap-0.5 ml-auto">
                    <span className="w-1.5 h-1.5 rounded-full bg-action animate-bounce" style={{ animationDelay: '0ms' }} />
                    <span className="w-1.5 h-1.5 rounded-full bg-action animate-bounce" style={{ animationDelay: '150ms' }} />
                    <span className="w-1.5 h-1.5 rounded-full bg-action animate-bounce" style={{ animationDelay: '300ms' }} />
                  </span>
                </div>
              )}

              {/* Current tool status + stop */}
              <div className="flex items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <svg className="w-3.5 h-3.5 animate-spin text-action shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                  </svg>
                  <span className="truncate text-ink-soft">{activeToolStatus || 'Agent streaming...'}</span>
                </div>
              </div>
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Message Input Box - Together.ai Obsidian Dock */}
      <div className="p-3 sm:p-4 bg-parchment border-t border-hairline space-y-2">
        {isFreeModelId(activeSession.model || '', undefined) && (
          <FreeModelNotice className="!py-2" />
        )}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="flex items-center gap-2"
        >
          <label htmlFor="agent-prompt" className="sr-only">
            {composerHint}
          </label>
          <input
            id="agent-prompt"
            type="text"
            autoComplete="off"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={composerHint}
            className="flex-1 min-h-[44px] px-4 py-3 rounded-full bg-canvas border border-hairline text-sm text-ink placeholder:text-ink-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-action transition"
          />
          {isProcessing ? (
            <button
              type="button"
              onClick={handleStopProcess}
              className="py-[11px] px-[22px] rounded-full border border-hairline bg-transparent text-ink hover:bg-canvas font-normal text-sm transition shrink-0 flex items-center gap-1.5"
              title="Stop the agent"
            >
              <span className="w-2 h-2 bg-ink rounded-sm" />
              Stop
            </button>
          ) : (
            <button
              type="submit"
              disabled={!input.trim()}
              className="py-[11px] px-[22px] rounded-full bg-action text-on-action hover:bg-action-focus disabled:opacity-30 font-normal text-sm transition shrink-0 flex items-center gap-1.5"
            >
              <span>Send</span>
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M14 5l7 7m0 0l-7 7m7-7H3" />
              </svg>
            </button>
          )}
        </form>
      </div>

      {/* Sessions History Flyout Drawer */}
      <SessionsHistoryDrawer
        isOpen={isSessionsDrawerOpen}
        onClose={() => setIsSessionsDrawerOpen(false)}
        sessions={sessions}
        activeSessionId={activeSessionId}
        onSelectSession={handleSelectSession}
        onNewSession={handleNewSession}
        onDeleteSession={handleDeleteSession}
        onRenameSession={handleRenameSession}
      />

      {/* Real-time Model Quick Switcher Modal */}
      <ModelSwitcherModal
        isOpen={isModelPickerOpen}
        onClose={() => setIsModelPickerOpen(false)}
        currentModel={activeSession.model || user?.aiModel || DEFAULT_CLIENT_OPENROUTER_MODEL}
        currentProvider={activeSession.provider || user?.aiProvider || 'openrouter'}
        onSelectModel={handleSelectModel}
      />
    </div>
  );
}
