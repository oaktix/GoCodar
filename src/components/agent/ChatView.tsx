'use client';

import React, { useState, useRef, useEffect } from 'react';
import { subscribeToPushNotifications } from '@/lib/notifications/push-service';

export interface ChatMessage {
  id: string;
  sender: 'user' | 'agent';
  content: string;
  timestamp: string;
  mode?: 'plan' | 'build';
  status?: 'queued' | 'thinking' | 'done' | 'error';
}

export function ChatView() {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: '1',
      sender: 'agent',
      content: "Hi! I'm your GoCodar AI agent. Choose Plan Mode to outline changes first or Build Mode to execute code changes immediately.",
      timestamp: 'Just now',
    },
  ]);
  const [input, setInput] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [executionMode, setExecutionMode] = useState<'plan' | 'build'>('plan');
  const [pushEnabled, setPushEnabled] = useState<boolean>(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleEnablePush = async () => {
    const success = await subscribeToPushNotifications();
    setPushEnabled(success);
  };

  const handleSend = async () => {
    if (!input.trim() || isProcessing) return;

    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      sender: 'user',
      content: input,
      mode: executionMode,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setIsProcessing(true);

    setTimeout(() => {
      const responseContent = executionMode === 'plan'
        ? `📋 **Plan Mode Output**\n\n1. **Research**: Inspected repo structure and project memory.\n2. **Proposed Changes**: Add requested feature components.\n3. **Verification Plan**: Run build/test loop.\n\n*Awaiting your approval to proceed to Build Mode.*`
        : `🛠️ **Build Mode Executed**\n\n1. Executed code changes in sandbox.\n2. Validated build & tests passed cleanly.\n3. Changes committed and pushed to GitHub.`;

      const agentMsg: ChatMessage = {
        id: (Date.now() + 1).toString(),
        sender: 'agent',
        content: responseContent,
        mode: executionMode,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };

      setMessages((prev) => [...prev, agentMsg]);
      setIsProcessing(false);
    }, 1200);
  };

  return (
    <div className="flex flex-col h-full bg-black">
      {/* Workspace Controls Header: Mode Switcher & Push Notifications */}
      <div className="px-4 py-2.5 bg-[#1d1d1f] border-b border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs">
        {/* Mode Switcher */}
        <div className="flex items-center gap-1.5 bg-black/50 p-1 rounded-xl border border-white/10">
          <button
            onClick={() => setExecutionMode('plan')}
            className={`px-3 py-1.5 rounded-lg font-semibold transition flex items-center gap-1.5 ${
              executionMode === 'plan'
                ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 shadow-sm'
                : 'text-white/60 hover:text-white'
            }`}
          >
            <span>📋</span> Plan Mode
          </button>

          <button
            onClick={() => setExecutionMode('build')}
            className={`px-3 py-1.5 rounded-lg font-semibold transition flex items-center gap-1.5 ${
              executionMode === 'build'
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 shadow-sm'
                : 'text-white/60 hover:text-white'
            }`}
          >
            <span>🛠️</span> Build Mode
          </button>
        </div>

        {/* Push Notification Toggle */}
        <button
          onClick={handleEnablePush}
          className={`px-2.5 py-1 rounded-lg border flex items-center gap-1.5 transition ${
            pushEnabled
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
              : 'bg-white/5 border-white/10 text-white/70 hover:text-white'
          }`}
        >
          <span>🔔</span>
          <span>{pushEnabled ? 'Push Enabled' : 'Enable Push Notifications'}</span>
        </button>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-5 space-y-5">
        {messages.map((m) => (
          <div
            key={m.id}
            className={`flex flex-col ${m.sender === 'user' ? 'items-end' : 'items-start'}`}
          >
            <span className="text-[10px] text-[#86868b] mb-1 px-1 flex items-center gap-1">
              {m.sender === 'user' ? 'You' : 'GoCodar'} · {m.timestamp}
              {m.mode && (
                <span className={`px-1.5 py-0.2 rounded text-[9px] uppercase font-bold ${
                  m.mode === 'plan' ? 'bg-cyan-500/20 text-cyan-300' : 'bg-emerald-500/20 text-emerald-300'
                }`}>
                  {m.mode}
                </span>
              )}
            </span>
            <div
              className={`max-w-[85%] sm:max-w-[72%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                m.sender === 'user'
                  ? 'bg-[#2997ff] text-white rounded-br-md shadow-lg shadow-[#2997ff]/20'
                  : 'bg-[#1d1d1f] border border-white/10 text-[#f5f5f7] rounded-bl-md'
              }`}
            >
              {m.content}
            </div>
          </div>
        ))}

        {isProcessing && (
          <div className="flex items-center space-x-2">
            <div className="bg-[#1d1d1f] border border-white/10 rounded-2xl rounded-bl-md px-4 py-3">
              <div className="flex items-center space-x-1.5">
                {[0, 1, 2].map((i) => (
                  <span
                    key={i}
                    className="block w-1.5 h-1.5 rounded-full bg-[#86868b]"
                    style={{ animation: `bounce 1.2s ease-in-out ${i * 0.2}s infinite` }}
                  />
                ))}
              </div>
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="px-3 pt-2 pb-[calc(env(safe-area-inset-bottom,0px)+72px)] md:pb-3 bg-black border-t border-white/10">
        <div className="flex items-end gap-2 max-w-3xl mx-auto">
          <textarea
            rows={1}
            value={input}
            onChange={(e) => {
              setInput(e.target.value);
              e.target.style.height = 'auto';
              e.target.style.height = `${Math.min(e.target.scrollHeight, 120)}px`;
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
            placeholder={
              executionMode === 'plan'
                ? 'Describe what to plan (agent will draft plan & wait for approval)...'
                : 'Describe what to build (agent will execute changes & run sandbox builds)...'
            }
            className="flex-1 resize-none bg-[#1d1d1f] border border-white/10 rounded-2xl px-4 py-3 text-sm text-[#f5f5f7] focus:outline-none focus:ring-2 focus:ring-[#2997ff]/50 placeholder-[#86868b] leading-relaxed"
            style={{ minHeight: '44px', maxHeight: '120px' }}
          />
          <button
            onClick={handleSend}
            disabled={!input.trim() || isProcessing}
            className="shrink-0 bg-[#2997ff] hover:bg-[#0077ed] disabled:opacity-40 text-white w-11 h-11 rounded-full flex items-center justify-center transition-all shadow-lg shadow-[#2997ff]/20"
          >
            <svg viewBox="0 0 24 24" fill="none" className="w-5 h-5" xmlns="http://www.w3.org/2000/svg">
              <path d="M5 12h14M13 6l6 6-6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </button>
        </div>
      </div>

      <style>{`
        @keyframes bounce {
          0%, 80%, 100% { transform: translateY(0); opacity: 0.4; }
          40% { transform: translateY(-5px); opacity: 1; }
        }
      `}</style>
    </div>
  );
}

