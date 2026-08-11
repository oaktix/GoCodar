'use client';

import React, { useState } from 'react';

export function MemoryViewer() {
  const [activeDoc, setActiveDoc] = useState<'MEMORY' | 'REQUIREMENTS' | 'ARCHITECTURE' | 'DECISIONS' | 'CONVENTIONS' | 'TASKS'>('MEMORY');

  const docs = [
    { id: 'MEMORY', name: 'MEMORY.md', title: 'Project Knowledge' },
    { id: 'REQUIREMENTS', name: 'REQUIREMENTS.md', title: 'Product Requirements' },
    { id: 'ARCHITECTURE', name: 'ARCHITECTURE.md', title: 'Technical Architecture' },
    { id: 'DECISIONS', name: 'DECISIONS.md', title: 'Decision Log' },
    { id: 'CONVENTIONS', name: 'CONVENTIONS.md', title: 'Coding Conventions' },
    { id: 'TASKS', name: 'TASKS.md', title: 'Task Backlog' },
  ] as const;

  return (
    <div className="flex flex-col h-full bg-[var(--bg-primary)] p-4">
      <h2 className="text-lg font-bold mb-3 flex items-center space-x-2">
        <span>🧠</span>
        <span>Project Memory (.agent/)</span>
      </h2>

      {/* Memory Nav */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mb-4">
        {docs.map((d) => (
          <button
            key={d.id}
            onClick={() => setActiveDoc(d.id)}
            className={`p-2.5 rounded-xl border text-left text-xs transition-all ${
              activeDoc === d.id
                ? 'border-[var(--accent-color)] bg-[var(--bg-card)] text-[var(--accent-color)] font-semibold shadow-sm'
                : 'border-[var(--border-color)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <div className="font-mono">{d.name}</div>
            <div className="text-[10px] text-[var(--text-secondary)] truncate">{d.title}</div>
          </button>
        ))}
      </div>

      {/* Memory Document Viewer */}
      <div className="flex-1 bg-[var(--bg-card)] border border-[var(--border-color)] rounded-xl p-4 overflow-y-auto text-sm leading-relaxed mb-16 md:mb-0">
        <h3 className="font-bold border-b border-[var(--border-color)] pb-2 mb-3">
          .agent/{activeDoc}.md
        </h3>
        <p className="text-[var(--text-secondary)] italic text-xs mb-4">
          This project memory is automatically retrieved by the GoCodar Context Engine during agent tasks.
        </p>
        <pre className="font-mono text-xs text-[var(--text-primary)] whitespace-pre-wrap">
          {`# ${activeDoc}\n\nNo manual overrides recorded for ${activeDoc}.md.\nThe agent runtime reads and updates this file whenever critical long-term decisions are made.`}
        </pre>
      </div>
    </div>
  );
}
