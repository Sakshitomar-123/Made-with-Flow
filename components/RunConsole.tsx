import React, { useEffect, useRef } from 'react';

import { useWorkflowStore } from '../lib/store';

const ICON: Record<string, string> = {
  info: '▸',
  success: '✓',
  warn: '!',
  error: '✕',
  branch: '⑂',
};

export default function RunConsole() {
  const logs = useWorkflowStore((s) => s.runtime.logs);
  const running = useWorkflowStore((s) => s.runtime.running);
  const visible = useWorkflowStore((s) => s.panel.logs);
  const togglePanel = useWorkflowStore((s) => s.togglePanel);
  const clearLogs = useWorkflowStore((s) => s.clearLogs);
  const focusNode = useWorkflowStore((s) => s.focusNode);
  const nodes = useWorkflowStore((s) => s.nodes);
  const scroller = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scroller.current) scroller.current.scrollTop = scroller.current.scrollHeight;
  }, [logs]);

  if (!visible) return null;

  const labelOf = (id?: string) => nodes.find((n) => n.id === id)?.data.label;

  return (
    <div className={`wf-console ${running ? 'is-running' : ''}`}>
      <div className="wf-console-head">
        <span className={`wf-console-title ${running ? 'is-running' : ''}`}>
          {running ? '● running simulation…' : 'Run console'}
        </span>
        <span className="wf-console-count">{logs.length} entries</span>
        <button type="button" className="wf-tbtn wf-tbtn--sm" onClick={clearLogs}>
          clear
        </button>
        <button
          type="button"
          className="wf-tbtn wf-tbtn--sm"
          onClick={() => togglePanel('logs')}
          title="Hide console"
        >
          ▾ hide
        </button>
      </div>
      <div className="wf-console-body" ref={scroller}>
        {logs.length === 0 ? (
          <div className="wf-console-empty">
            Press <b>▶ Run</b> to simulate the workflow. Every trigger, condition branch, action,
            delay and notification will be logged here.
          </div>
        ) : (
          logs.map((l) => (
            <div
              key={l.id}
              className={`wf-log wf-log--${l.level}`}
              onClick={() => l.node && focusNode(l.node)}
              title={l.node ? 'Jump to node' : undefined}
            >
              <span className="wf-log-time">{l.time}</span>
              <span className="wf-log-icon">{ICON[l.level] ?? '•'}</span>
              <span className="wf-log-msg">{l.message}</span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
