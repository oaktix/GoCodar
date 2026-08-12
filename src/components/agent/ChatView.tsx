'use client';

import React, { useState, useRef, useEffect } from 'react';
import { subscribeToPushNotifications } from '@/lib/notifications/push-service';
import { retrieveAiKey } from '@/lib/security/key-store';
import { useAuth } from '@/lib/auth/auth-context';

export interface ChatMessage {
  id: string;
  sender: 'user' | 'agent';
  content: string;
  timestamp: string;
  mode?: 'plan' | 'build';
  status?: 'queued' | 'thinking' | 'done' | 'error' | 'stopped';
}

export function ChatView() {
  const { user } = useAuth();
  
  // Persistent Conversation Memory: restore previous chat history on mount
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('gocodar_chat_messages');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch {}
    }
    return [
      {
        id: '1',
        sender: 'agent',
        content: `Connected to **${user?.aiProvider || 'OpenRouter'}** (${user?.aiModel || 'Claude 3.5'}). Ask me to inspect your repo, outline plans, or build features.`,
        timestamp: 'Just now',
      },
    ];
  });

  const [input, setInput] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [executionMode, setExecutionMode] = useState<'plan' | 'build'>('plan');
  const [pushEnabled, setPushEnabled] = useState<boolean>(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  
  // Process Abort Controller for stopping agent runs in-flight
  const abortControllerRef = useRef<AbortController | null>(null);

  // Sync messages to localStorage whenever state changes
  useEffect(() => {
    if (typeof window !== 'undefined' && messages.length > 0) {
      try {
        localStorage.setItem('gocodar_chat_messages', JSON.stringify(messages));
      } catch {}
    }
  }, [messages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleEnablePush = async () => {
    const success = await subscribeToPushNotifications();
    setPushEnabled(success);
  };

  // Stop active AI process / stream execution
  const handleStopProcess = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setIsProcessing(false);

    const stoppedMsg: ChatMessage = {
      id: Date.now().toString(),
      sender: 'agent',
      content: '⏹️ Process stopped by user.',
      mode: executionMode,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      status: 'stopped',
    };
    setMessages((prev) => [...prev, stoppedMsg]);
  };

  // Rescind last action / prompt turn
  const handleRescindAction = () => {
    if (messages.length <= 1) return;

    // Find last user message to restore to input bar
    const lastUserMsg = [...messages].reverse().find((m) => m.sender === 'user');
    if (lastUserMsg) {
      setInput(lastUserMsg.content.replace(/^\[Mode: (PLAN|BUILD)\]\n/, ''));
    }

    // Pop the last user & agent message turn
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
    if (confirm('Clear chat conversation history?')) {
      const initMsg: ChatMessage[] = [
        {
          id: Date.now().toString(),
          sender: 'agent',
          content: `Chat memory reset. Connected to **${user?.aiProvider || 'OpenRouter'}** (${user?.aiModel || 'Claude 3.5'}). What would you like to build next?`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ];
      setMessages(initMsg);
      if (typeof window !== 'undefined') {
        localStorage.setItem('gocodar_chat_messages', JSON.stringify(initMsg));
      }
    }
  };

  const handleSend = async () => {
    if (!input.trim() || isProcessing) return;

    const userPrompt = input.trim();
    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      sender: 'user',
      content: userPrompt,
      mode: executionMode,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setIsProcessing(true);

    // Initialize AbortController
    const controller = new AbortController();
    abortControllerRef.current = controller;

    // Prepare message history for live AI endpoint
    const history = messages
      .filter((m) => m.sender === 'user' || m.sender === 'agent')
      .slice(-12)
      .map((m) => ({
        role: m.sender === 'user' ? 'user' : 'assistant',
        content: m.content,
      }));

    history.push({ role: 'user', content: `[Mode: ${executionMode.toUpperCase()}]\n${userPrompt}` });

    try {
      const aiKey = retrieveAiKey();
      if (!aiKey) {
        throw new Error('No AI API key found. Please re-enter your key in Settings → AI Provider.');
      }

      const res = await fetch('/api/agent/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          messages: history,
          provider: user?.aiProvider || 'openrouter',
          model: user?.aiModel || 'anthropic/claude-3.5-sonnet',
          apiKey: aiKey,
          repo: user?.selectedRepo,
          branch: user?.selectedBranch || 'main',
          githubToken: user?.githubAccessToken,
        }),
      });

      const data = await res.json();

      if (!res.ok || data.error) {
        throw new Error(data.error || 'Failed to receive response from AI model.');
      }

      const agentMsg: ChatMessage = {
        id: (Date.now() + 1).toString(),
        sender: 'agent',
        content: data.content,
        mode: executionMode,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };

      setMessages((prev) => [...prev, agentMsg]);
    } catch (err: any) {
      if (err.name === 'AbortError') {
        // Handled in handleStopProcess
        return;
      }
      const errorMsg: ChatMessage = {
        id: (Date.now() + 1).toString(),
        sender: 'agent',
        content: `⚠️ **Connection Error**: ${err?.message || 'Unable to reach AI provider.'}`,
        mode: executionMode,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        status: 'error',
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setIsProcessing(false);
      abortControllerRef.current = null;
    }
  };

  return (
    <div className="flex flex-col h-full bg-black font-sans">
      {/* Header Bar */}
      <div className="px-4 py-2.5 bg-[#1c1c1e] border-b border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs">
        {/* Mode Switcher */}
        <div className="flex items-center gap-1 bg-black/40 p-1 rounded-2xl border border-white/10">
          <button
            onClick={() => setExecutionMode('plan')}
            className={`px-3 py-1.5 rounded-xl font-semibold transition flex items-center gap-1.5 ${
              executionMode === 'plan'
                ? 'bg-[#2997ff]/20 text-[#2997ff] border border-[#2997ff]/40 shadow-sm'
                : 'text-white/60 hover:text-white'
            }`}
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
            </svg>
            Plan Mode
          </button>

          <button
            onClick={() => setExecutionMode('build')}
            className={`px-3 py-1.5 rounded-xl font-semibold transition flex items-center gap-1.5 ${
              executionMode === 'build'
                ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 shadow-sm'
                : 'text-white/60 hover:text-white'
            }`}
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" />
            </svg>
            Build Mode
          </button>
        </div>

        {/* Action controls & Model indicator */}
        <div className="flex items-center gap-2">
          {/* Rescind Last Action button */}
          <button
            onClick={handleRescindAction}
            disabled={messages.length <= 1 || isProcessing}
            className="px-2.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 disabled:opacity-30 border border-white/10 text-white/70 hover:text-white transition flex items-center gap-1.5 text-[11px]"
            title="Rescind last prompt action and restore prompt"
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" />
            </svg>
            Rescind
          </button>

          <span className="px-2.5 py-1 rounded-full bg-white/5 border border-white/10 text-white/70 text-[11px] font-mono flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            {user?.aiModel || 'claude-3.5-sonnet'}
          </span>

          <button
            onClick={handleClearHistory}
            className="p-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white/60 hover:text-rose-400 transition"
            title="Clear conversation history"
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
          </button>
        </div>
      </div>

      {/* Messages Stream Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.map((m) => (
          <div
            key={m.id}
            className={`flex flex-col ${m.sender === 'user' ? 'items-end' : 'items-start'}`}
          >
            <div className="flex items-center gap-2 mb-1 text-[10px] text-white/40">
              <span>{m.sender === 'user' ? 'You' : 'GoCodar AI'}</span>
              <span>•</span>
              <span>{m.timestamp}</span>
              {m.mode && (
                <span className={`capitalize px-1.5 py-0.2 rounded font-semibold ${m.mode === 'plan' ? 'bg-[#2997ff]/20 text-[#2997ff]' : 'bg-emerald-500/20 text-emerald-400'}`}>
                  {m.mode}
                </span>
              )}
            </div>

            <div
              className={`max-w-[85%] sm:max-w-[75%] p-4 rounded-2xl text-xs leading-relaxed ${
                m.sender === 'user'
                  ? 'bg-[#2997ff] text-white rounded-br-none shadow-md font-medium'
                  : m.status === 'stopped'
                  ? 'bg-amber-500/10 border border-amber-500/20 text-amber-300 rounded-bl-none font-mono'
                  : 'bg-[#1c1c1e] border border-white/10 text-[#f5f5f7] rounded-bl-none shadow-sm whitespace-pre-wrap font-mono'
              }`}
            >
              {m.content}
            </div>
          </div>
        ))}

        {isProcessing && (
          <div className="flex items-center justify-between p-3 rounded-2xl bg-white/5 border border-white/10 text-xs text-white/70 font-mono">
            <div className="flex items-center gap-2">
              <svg className="w-4 h-4 animate-spin text-[#2997ff]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              <span>AI agent processing response...</span>
            </div>

            {/* Stop Process Button */}
            <button
              onClick={handleStopProcess}
              className="px-3 py-1 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-400 border border-rose-500/40 text-[11px] font-bold transition flex items-center gap-1.5"
            >
              <span className="w-2 h-2 bg-rose-400 rounded-sm" />
              Stop Process
            </button>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Message Input Box */}
      <div className="p-3 bg-[#1c1c1e] border-t border-white/10">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="flex items-center gap-2"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              executionMode === 'plan'
                ? 'Describe what you want to build or plan...'
                : 'Enter code change instructions to execute...'
            }
            className="flex-1 px-4 py-3 rounded-2xl bg-black/50 border border-white/10 text-xs text-white placeholder-white/40 focus:outline-none focus:border-[#2997ff] transition"
          />
          {isProcessing ? (
            <button
              type="button"
              onClick={handleStopProcess}
              className="p-3 rounded-2xl bg-rose-600 hover:bg-rose-500 text-white font-bold transition shadow-md shrink-0 flex items-center justify-center"
              title="Stop active agent process"
            >
              <span className="w-3.5 h-3.5 bg-white rounded-sm" />
            </button>
          ) : (
            <button
              type="submit"
              disabled={!input.trim()}
              className="p-3 rounded-2xl bg-[#2997ff] hover:bg-[#0077ed] disabled:opacity-40 text-white font-bold transition shadow-md shrink-0"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M14 5l7 7m0 0l-7 7m7-7H3" />
              </svg>
            </button>
          )}
        </form>
      </div>
    </div>
  );
}
