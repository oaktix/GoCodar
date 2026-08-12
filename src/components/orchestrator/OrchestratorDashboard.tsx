'use client';

import React, { useState, useEffect, useRef } from 'react';
import { AIOrchestrator } from '@/lib/orchestrator/orchestrator';
import { OrchestratorState, OrchestratorEvent, OrchestratorTask } from '@/lib/orchestrator/types';
import { sendLocalNotification } from '@/lib/notifications/push-service';

interface OrchestratorDashboardProps {
  repo?: string;
  branch?: string;
}

let globalOrchestrator: AIOrchestrator | null = null;

function getGlobalOrchestrator(): AIOrchestrator {
  if (!globalOrchestrator) {
    globalOrchestrator = new AIOrchestrator();
    globalOrchestrator.addEventListener((event: OrchestratorEvent) => {
      const detail = { type: event.type, payload: event.payload, timestamp: event.timestamp };
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('orchestrator:event', { detail }));
      }
    });
  }
  return globalOrchestrator;
}

let currentObjectiveDescription = '';
let currentRepo = '';
let currentBranch = '';

export function setOrchestratorRequest(description: string, repo?: string, branch?: string) {
  currentObjectiveDescription = description;
  currentRepo = repo || '';
  currentBranch = branch || 'main';
}

export function OrchestratorDashboard({ repo, branch }: OrchestratorDashboardProps) {
  const [orchestratorState, setOrchestratorState] = useState<OrchestratorState | null>(null);
  const [context, setContext] = useState<string>('');
  const [isRunning, setIsRunning] = useState(false);
  const [lastError, setLastError] = useState<string | null>(null);
  const [currentMode, setCurrentMode] = useState<'plan' | 'build'>('plan');
  
  const orchestratorRef = useRef<AIOrchestrator | null>(null);

  useEffect(() => {
    const orch = getGlobalOrchestrator();
    orchestratorRef.current = orch;

    const handleEvent = (event: OrchestratorEvent) => {
      const newState = orch.getState();
      setOrchestratorState(newState);
      setCurrentMode(newState.mode);
      
      setOrchestratorState(newState);

      if (event.type === 'task_completed') {
        const task = event.payload as OrchestratorTask;
        if (task.status === 'failed') {
          setLastError(task.error || 'Task failed');
        }
        if (task.status === 'completed' && task.type === 'build') {
          sendLocalNotification(
            'Build Complete!',
            'Your request has been implemented and committed to GitHub.',
            '/app'
          );
        }
      }
      
      if (event.type === 'mode_switched') {
        setCurrentMode(event.payload.to);
      }
    };

    orch.addEventListener(handleEvent);
    
    if (typeof window !== 'undefined') {
      window.addEventListener('orchestrator:event', handleEvent as EventListener);
    }

    return () => {
      if (typeof window !== 'undefined') {
        window.removeEventListener('orchestrator:event', handleEvent as EventListener);
      }
    };
  }, []);

  const buildContextForAI = (objectives: OrchestratorState['objectives']): string => {
    const currentObj = objectives.find(o => o.id === orchestratorState?.currentObjectiveId);
    const currentTask = orchestratorState?.currentTaskId 
      ? objectives.flatMap(o => o.assignedTasks).find(t => t.id === orchestratorState.currentTaskId)
      : null;

    const contextParts = [
      `## Session: GoCodar`,
      `## Repository: ${repo || 'none'}`,
      `## Branch: ${branch || 'main'}`,
      `## Current Mode: ${currentMode}`,
      `## Processing: ${isRunning}`,
      '',
      `## User Request`,
      currentObjectiveDescription || 'No active request',
      '',
      '## Active Objectives',
      ...objectives.map(obj => `- ${obj.id.substring(0, 8)}: ${obj.title} [${obj.status}]`),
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
    if (orchestratorState) {
      const ctx = buildContextForAI(orchestratorState.objectives);
      setContext(ctx);
    }
  }, [orchestratorState, currentMode, isRunning]);

  const currentObjective = orchestratorState?.currentObjectiveId 
    ? orchestratorState.objectives.find(o => o.id === orchestratorState.currentObjectiveId)
    : null;
    
  const currentTask = currentObjective?.assignedTasks.find(t => t.id === orchestratorState?.currentTaskId);

  const SkillBadge = ({ skill, active }: { skill: string; active: boolean }) => (
    <div className={`px-2 py-1 rounded text-xs font-mono ${
      active ? 'bg-emerald-500/30 text-emerald-400' : 'bg-white/5 text-white/50'
    }`}>
      {skill}
    </div>
  );

  const handleCreatePlan = () => {
    if (!currentObjectiveDescription) return;
    
    if (orchestratorRef.current) {
      setLastError(null);
      orchestratorRef.current.createObjective(currentObjectiveDescription, { repo, branch });
      const firstObj = orchestratorState?.objectives[0];
      if (firstObj && orchestratorRef.current) {
        orchestratorRef.current.planObjective(firstObj.id, {
          provider: 'openrouter',
          apiKey: process.env.NEXT_PUBLIC_OPENROUTER_API_KEY || '',
          model: 'anthropic/claude-3.5-sonnet',
          userRequest: currentObjectiveDescription,
        }).catch(e => setLastError(e.message));
      }
    }
  };

  return (
    <div className="fixed bottom-20 right-4 w-96 max-h-96 bg-[#1a1a1e] border border-white/10 rounded-xl shadow-xl flex flex-col">
      <div className="px-4 py-2.5 bg-[#0f0f11] border-b border-white/10 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <span className="text-xs font-semibold text-white">Orchestrator</span>
        </div>
        <div className="text-xs text-white/40 font-mono">
          {orchestratorState?.mode?.toUpperCase() || 'PLAN'}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3">
        {currentObjective ? (
          <div className="space-y-3">
            <div className="mb-3">
              <div className="text-xs text-white/40 mb-1">Active Skill</div>
              <div className="flex items-center gap-2">
                <SkillBadge skill="AI Agent" active={true} />
                <SkillBadge skill="Developer" active={false} />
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
                  <span className="text-[10px] text-white/40">{currentTask.status.replace('_', ' ')}</span>
                </div>
              </div>
            )}

            <details className="group">
              <summary className="text-[10px] text-white/40 hover:text-white cursor-pointer mb-2">
                Context Sent to AI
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

          <div className="flex items-center gap-2">
            {!isRunning && !orchestratorState?.currentObjectiveId && (
              <button
                onClick={handleCreatePlan}
                disabled={!currentObjectiveDescription}
                className="flex-1 px-3 py-1.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-30 text-white text-xs rounded font-medium transition"
              >
                Plan & Build
              </button>
            )}
            
            {isRunning && (
              <button
                onClick={() => {
                  setIsRunning(false);
                }}
                className="px-3 py-1.5 bg-rose-600 hover:bg-rose-500 text-white text-xs rounded font-medium transition"
              >
                Stop
              </button>
            )}
            
            {orchestratorState?.currentObjectiveId && !isRunning && (
              <button
                onClick={() => {
                  if (orchestratorRef.current) {
                    const obj = orchestratorState.objectives.find(o => o.id === orchestratorState.currentObjectiveId);
                    const pendingTask = obj?.assignedTasks.find(t => t.status !== 'completed');
                    if (pendingTask) {
                      orchestratorRef.current?.switchMode(pendingTask.type);
                    }
                  }
                }}
                className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs rounded font-medium transition"
              >
                Continue
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}