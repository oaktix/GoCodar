# Implementation Plan: Mobile Antigravity — Reconnection & Wake-Up Resume + Inline Diff & 1-Tap Merge

This engineering plan provides detailed specifications for another agent or engineer to implement two mobile-native Antigravity features in GoCoder:
1. **Reconnection & Wake-Up Resume**: Never drop state or abort when the user locks their phone or switches apps. Automatically catch up on background run progress upon refocus.
2. **Inline Diff & 1-Tap Merge in Chat**: Render an interactive diff card directly in the conversation stream with single-tap merge/discard actions, removing the need to navigate to the Git tab.

---

## Feature 1: Reconnection & Wake-Up Resume (Mobile Background Resilience)

### Problem Statement
Mobile Safari and Android Chrome throttle or suspend active TCP/SSE connections after 30–60 seconds in the background. When the user switches to another app or locks their phone, the streaming connection disconnects, leaving the client in a broken "processing" state even though the backend or GitHub commits continue.

### Architecture

```
[Mobile Phone Locks / App Suspends]
         │
         ▼
[SSE Connection Closes / Drops]
         │
         ▼
[Backend Run Logger continues run in Supabase or server cache: `agent_run_logs`]
         │
         ▼
[User Returns / Focuses Window (`visibilitychange` / `window.onfocus`)]
         │
         ▼
[Client checks activeRunId in localStorage]
         │
         ├── Run still running? ──> Poll `/api/runs/status?runId=...` & resume stream
         │
         └── Run completed? ─────> Reconcile latest messages, tasks completed, diff, and show Done state
```

### Proposed Changes

#### 1. Backend: Run Status Reconnection Endpoint
- **Create [NEW] `src/app/api/runs/status/route.ts`**:
  - Query params: `runId`
  - Returns run details from `agent_run_logs` (or in-memory cache if running without Supabase):
    ```json
    {
      "status": "running" | "completed" | "failed",
      "mode": "plan" | "build",
      "agent_branch": "agent/r-xxxx",
      "files_written": 3,
      "verification_status": "passed" | "queued" | "failed",
      "completion_summary": "...",
      "rounds": 4,
      "updated_at": 1718000000
    }
    ```

#### 2. Frontend: Wake-Up Reconnection Listener in `src/components/agent/ChatView.tsx`
- **Persist Active Run State**:
  - When a stream starts and receives `run_info`, save `{ activeRunId, agentMsgId, startTime }` to `localStorage.setItem('gocodar_active_run', ...)`.
  - When a stream completes or errors, remove or mark finished in `localStorage`.
- **Add Visibility & Focus Handler**:
  ```typescript
  useEffect(() => {
    const handleVisibilityChange = async () => {
      if (document.visibilityState === 'visible') {
        const savedRun = localStorage.getItem('gocodar_active_run');
        if (savedRun && isProcessing) {
          // Verify if stream was killed by browser suspension
          const { runId, agentMsgId } = JSON.parse(savedRun);
          const res = await fetch(`/api/runs/status?runId=${runId}`);
          if (res.ok) {
            const data = await res.json();
            if (data.status === 'completed') {
              // Catch up UI immediately to completed state
              setIsProcessing(false);
              setMessages(prev => prev.map(m => m.id === agentMsgId ? {
                ...m,
                status: 'done',
                content: data.completion_summary || m.content
              } : m));
            }
          }
        }
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', handleVisibilityChange);
    };
  }, [isProcessing]);
  ```

---

## Feature 2: Inline Diff & 1-Tap Merge in Chat

### Problem Statement
In Build Mode, changes are committed to a disposable agent branch (`agent/r-xxxx`). Users currently have to switch to the "Git" tab, open the changes review panel, review the diff, and click merge. On mobile, this context switch is friction-heavy.

### Architecture
When the run finishes in Build Mode, the agent emits an inline card inside the message showing:
1. Agent branch name (`agent/r-xxxx` based on `main`).
2. Quick summary chips (`+X lines`, `-Y lines`, `Z files changed`).
3. Tap-to-expand collapsible diff list.
4. **"Approve & Merge to Main"** button (green) and **"Discard Changes"** button (subtle red).

### Proposed Changes

#### 1. Backend: Compare Diff Data inside `completeRun` or Dedicated Action
- Emit `mergeData` in the `done` SSE event in `src/app/api/agent/stream/route.ts`:
  ```json
  {
    "type": "done",
    "content": "...",
    "mergeData": {
      "baseBranch": "main",
      "agentBranch": "agent/r-1738491",
      "filesChanged": 2,
      "additions": 45,
      "deletions": 8
    }
  }
  ```

#### 2. Chat Message Model Update in `src/components/agent/ChatView.tsx`
- Extend `ChatMessage` interface:
  ```typescript
  export interface ChatMessage {
    // ... existing fields ...
    mergeInfo?: {
      baseBranch: string;
      agentBranch: string;
      status: 'pending' | 'merged' | 'discarded';
      filesChanged?: number;
      additions?: number;
      deletions?: number;
    };
  }
  ```

#### 3. Inline Merge Action Card in `src/components/agent/ChatView.tsx`
- Render inside message card below the task timeline:
  ```tsx
  {m.mergeInfo && m.mergeInfo.status === 'pending' && (
    <div className="mt-3 p-3 rounded-xl bg-black/50 border border-emerald-500/30 space-y-2.5">
      <div className="flex items-center justify-between text-[11px]">
        <span className="font-semibold text-emerald-400 flex items-center gap-1">
          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
          Changes Ready to Merge
        </span>
        <span className="text-white/40 font-mono text-[10px]">
          {m.mergeInfo.agentBranch} ➔ {m.mergeInfo.baseBranch}
        </span>
      </div>

      <div className="flex items-center gap-2 text-[11px]">
        <button
          onClick={() => handleInlineMerge(m.id, m.mergeInfo.agentBranch, m.mergeInfo.baseBranch)}
          className="flex-1 py-2 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-medium text-xs shadow transition flex items-center justify-center gap-1.5"
        >
          Approve & Merge
        </button>
        <button
          onClick={() => handleInlineDiscard(m.id, m.mergeInfo.agentBranch)}
          className="py-2 px-3 rounded-lg bg-white/5 hover:bg-rose-500/20 text-white/50 hover:text-rose-400 border border-white/10 text-xs transition"
        >
          Discard
        </button>
      </div>
    </div>
  )}
  ```

- Connect `handleInlineMerge` to the existing merge endpoint:
  ```typescript
  const handleInlineMerge = async (msgId: string, agentBranch: string, baseBranch: string) => {
    try {
      const res = await fetch('/api/github/merge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          repo: user?.selectedRepo,
          base: baseBranch,
          head: agentBranch,
          githubToken: user?.githubAccessToken,
        }),
      });
      if (res.ok) {
        setMessages(prev => prev.map(m => m.id === msgId && m.mergeInfo ? {
          ...m,
          mergeInfo: { ...m.mergeInfo, status: 'merged' }
        } : m));
        showToast('Successfully merged to ' + baseBranch);
      }
    } catch (e) {
      showToast('Merge failed. Check permissions.');
    }
  };
  ```

---

## Verification Plan

### Automated Tests
- Run `npx tsc --noEmit` to verify type safety across new endpoints and components.

### Manual Verification
1. **Reconnection Test**:
   - Start an agent run in Build Mode.
   - Switch browser tab or minimize window for 15 seconds.
   - Re-open tab: verify that the run status and completion caught up cleanly without getting stuck in a spin loop.
2. **Inline Merge Test**:
   - Let the agent finish writing changes.
   - Verify the "Changes Ready to Merge" card appears directly in the chat message.
   - Click "Approve & Merge" and verify changes are merged into the target branch without leaving the conversation.
