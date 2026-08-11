'use client';

import React, { useState } from 'react';

export function MobileEditor() {
  const [selectedFile, setSelectedFile] = useState('src/app/page.tsx');
  const [content, setContent] = useState(`// Selected: src/app/page.tsx\nexport default function Page() {\n  return <h1>GoCodar App</h1>;\n}`);

  const files = [
    'src/app/page.tsx',
    'src/app/globals.css',
    'src/lib/agent/runtime.ts',
    'src/lib/security/scanner.ts',
    '.agent/MEMORY.md',
    '.agent/REQUIREMENTS.md',
  ];

  return (
    <div className="flex flex-col h-full bg-[var(--bg-primary)]">
      {/* File Strip */}
      <div className="flex items-center space-x-2 overflow-x-auto p-2 bg-[var(--bg-surface)] border-b border-[var(--border-color)]">
        {files.map((f) => (
          <button
            key={f}
            onClick={() => setSelectedFile(f)}
            className={`px-3 py-1.5 text-xs rounded-lg whitespace-nowrap transition-colors ${
              selectedFile === f
                ? 'bg-[var(--accent-color)] text-white font-medium'
                : 'bg-[var(--bg-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            {f.split('/').pop()}
          </button>
        ))}
      </div>

      {/* Code Editor Mock / Container */}
      <div className="flex-1 p-3 font-mono text-xs overflow-auto bg-[var(--bg-primary)]">
        <textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          className="w-full h-full bg-transparent text-[var(--text-primary)] outline-none resize-none"
          spellCheck={false}
        />
      </div>

      {/* Editor Controls */}
      <div className="flex items-center justify-between p-3 bg-[var(--bg-surface)] border-t border-[var(--border-color)] pb-20 md:pb-3 text-xs">
        <span className="text-[var(--text-secondary)]">{selectedFile}</span>
        <button
          onClick={() => alert('Changes saved')}
          className="bg-[var(--accent-color)] text-white px-3 py-1.5 rounded-lg font-medium"
        >
          Save
        </button>
      </div>
    </div>
  );
}
