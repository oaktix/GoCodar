'use client';

import React, { useState, useEffect, useRef } from 'react';
import { OrchestratorState, OrchestratorEvent, OrchestratorTask, OrchestratorObjective } from '@/lib/orchestrator/types';

interface OrchestratorDashboardProps {
  repo?: string;
  branch?: string;
}

let globalState: OrchestratorState | null = null;

export function OrchestratorDashboard({ repo, branch }: OrchestratorDashboardProps) {
  const [state, setState] = useState<OrchestratorState | null>(null);
  const [context, setContext] = useState<string>('');
  const [isRunning, setIsRunning] = useState(false);
  const [lastError, setLastError] = useState<string | null>(null);
  const [currentMode, setCurrentMode] = useState<'plan' | 'build'>('plan');
  
  const sessionIdRef = useRef<string>(`session_${Date.now()}`);

  useEffect(() => {
    const fetchState = async () => {
      try {
        const res = await fetch(`/api/orchestrator?action=get_state&sessionId=${sessionIdRef.current}`);
        const data = await res.json();
        if (data.success) {
          setState(data.state);
          setCurrentMode(data.state.mode);
        }
      } catch (e) {
        console.error('Failed to fetch state:', e);
      }
    };

    fetchState();

    const handleEvent = (e: CustomEvent) => {
      const event = e.detail as OrchestratorEvent;
      if (event.type === 'mode_switched') {
        setCurrentMode(event.payload.to);
        fetchState();
      }
      if (event.type === 'task_completed') {
        const task = event.payload as OrchestratorTask;
        if (task.status === 'completed' && task.type === 'build') {
          sendBuildNotification();
        }
      }
    };

    window.addEventListener('orchestrator:event', handleEvent as EventListener);
    
    return () => {
      window.removeEventListener('orchestrator:event', handleEvent as EventListener);
    };
  }, []);

  const buildContextForAI = (s: OrchestratorState): string => {
    const currentObj = s.currentObjectiveId ? s.objectives.find(o => o.id === s.currentObjectiveId) : null;
    const currentTask = s.currentTaskId 
      ? s.objectives.flatMap(o => o.assignedTasks).find(t => t.id === s.currentTaskId)
      : null;

    const contextParts = [
      `## Session: GoCodar`,
      `## Repository: ${repo || 'none'}`,
      `## Branch: ${branch || 'main'}`,
      `## Current Mode: ${currentMode}`,
      `## Processing: ${isRunning}`,
      '',
      `## Active Objectives`,
      ...s.objectives.map(obj => `- ${obj.id.substring(0, 8)}: ${obj.title} [${obj.status}]`),
      '',
      '## Current Task',
      currentTask 
        ? `- Type: ${currentTask.type}\n  Status: ${currentTask.status}\n  ${currentTask.description.slice(0, 60)}`
        : 'None',
      '',
      '## Loading Skills',
      '- Reading files...',
      '- Checking code patterns...',
      '- Building implementation...',
      '',
      '## Active Skill Personas',
      '- Frontend Expert (UI/Components)',
      '- Backend Expert (API/Routes)',
      '- Database Expert (Schema/Queries)',
      '- System Architect (Design/Review)',
      '- Fullstack Engineer (General Dev)',
    ];

    return contextParts.join('\n');
  };

  useEffect(() => {
    if (state) {
      setContext(buildContextForAI(state));
    }
  }, [state, currentMode, isRunning]);

  const currentObjective = state?.currentObjectiveId 
    ? state.objectives.find(o => o.id === state.currentObjectiveId)
    : null;
    
  const currentTask = currentObjective?.assignedTasks.find(t => t.id === state?.currentTaskId);

  const sendBuildNotification = () => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      if (Notification.permission === 'granted') {
        new Notification('GoCodar Build Complete', {
          body: 'Your request has been implemented and committed to GitHub.',
          icon: '/favicon.ico',
        });
      }
    }
  };

  const startOrchestration = async (description: string) => {
    setIsRunning(true);
    setLastError(null);
    
    await fetch('/api/orchestrator', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'orchestrate',
        sessionId: sessionIdRef.current,
        userRequest: description,
        repo,
        branch: branch || 'main',
        token: process.env.NEXT_PUBLIC_GITHUB_TOKEN,
        autoSwitch: true,
      }),
    });
  };

  return (
    <div className="fixed bottom-20 right-4 w-96 max-h-96 bg-[#1a1a1e] border border-white/10 rounded-xl shadow-xl flex flex-col z-50">
      <div className="px-4 py-2.5 bg-[#0f0f11] border-b border-white/10 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <span className="text-xs font-semibold text-white">Orchestrator</span>
        </div>
        <div className="text-xs text-white/40 font-mono">
          {currentMode.toUpperCase()}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3">
        {currentObjective ? (
          <div className="space-y-3">
            <div className="mb-3">
              <div className="text-xs text-white/40 mb-1">Active Skill</div>
              <div className="flex items-center gap-2">
                <span className="px-2 py-1 rounded text-xs font-mono bg-emerald-500/30 text-emerald-400">AI Agent</span>
              </div>
            </div>

            <div className="bg-black/30 rounded-lg p-3">
              <div className="text-xs text-white/40 mb-1">Objective</div>
              <div className="text-sm font-medium text-white">{currentObjective.title}</div>
              <div className="text-[10px] text-white/30 mt-1">
                {currentObjective.description.slice(0, 80)}{currentObjective.description.length > 80 ? '...' : ''}
              </div>
            </div>

            {currentTask && (
              <div className="bg-black/30 rounded-lg p-3">
                <div className="text-xs text-white/40 mb-1">Current Task</div>
                <div className="text-sm text-white font-mono">{currentTask.title}</div>
                <div className="flex items-center gap-2 mt-1">
                  <span className="text-[10px] text-white/30">{currentTask.type}</span>
                  <div className={`w-2 h-2 rounded-full ${
                    currentTask.status === 'completed' ? 'bg-emerald-400' :
                    currentTask.status === 'in_progress' ? 'bg-blue-400' :
                    currentTask.status === 'failed' ? 'bg-rose-400' :
                    'bg-white/30'
                  }`} />
                  <span className="text-[10px] text-white/40 capitalize">{currentTask.status.replace('_', ' ')}</span>
                </div>
              </div>
            )}

            <details className="group">
              <summary className="text-[10px] text-white/40 hover:text-white cursor-pointer mb-2">
                Context Being Prepared
              </summary>
              <pre className="text-[10px] bg-black/40 p-2 rounded overflow-x-auto max-h-32">
                <code>{context}</code>
              </pre>
            </details>
          </div>
        ) : (
          <div className="text-center py-6 text-white/40">
            <div className="text-2xl mb-2 opacity-20">⚙️</div>
            <div className="text-xs">Orchestrator ready</div>
          </div>
        )}
      </div>

      <div className="p-3 border-t border-white/10 bg-[#0f0f11]">
        {lastError && (
          <div className="mb-2 p-2 bg-rose-500/10 border border-rose-500/20 rounded text-[10px] text-rose-400">
            {lastError}
          </div>
        )}
        
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-[10px]">
            <span className="text-white/40">Mode:</span>
            <span className={`px-2 py-0.5 rounded font-mono text-xs ${
              currentMode === 'plan' 
                ? 'bg-blue-500/20 text-blue-400' 
                : 'bg-emerald-500/20 text-emerald-400'
            }`}>
              {currentMode.toUpperCase()}
            </span>
          </div>

          <button
            onClick={() => {
              const newRequest = prompt('Enter your request:');
              if (newRequest) startOrchestration(newRequest);
            }}
            disabled={isRunning}
            className="w-full px-3 py-1.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-30 text-white text-xs rounded font-medium transition"
          >
            {isRunning ? 'Processing...' : 'Start Orchestration'}
          </button>
        </div>
      </div>
    </div>
  );
}