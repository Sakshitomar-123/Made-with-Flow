import React from 'react';

import { useWorkflowStore } from '../lib/store';

export default function IssuesPanel() {
  const issues = useWorkflowStore((s) => s.issues);
  const visible = useWorkflowStore((s) => s.panel.issues);
  const togglePanel = useWorkflowStore((s) => s.togglePanel);
  const focusNode = useWorkflowStore((s) => s.focusNode);
  const nodes = useWorkflowStore((s) => s.nodes);

  if (!visible) return null;

  const errors = issues.filter((i) => i.level === 'error');
  const warnings = issues.filter((i) => i.level === 'warning');

  return (
    <div className="wf-issues">
      <div className="wf-console-head">
        <span className="wf-console-title">
          Validation — {errors.length} error(s), {warnings.length} warning(s)
        </span>
        <button
          type="button"
          className="wf-tbtn wf-tbtn--sm"
          onClick={() => togglePanel('issues')}
          title="Hide"
        >
          ▾ hide
        </button>
      </div>
      <div className="wf-issues-body">
        {issues.length === 0 ? (
          <div className="wf-console-empty">
            <b>Looks good 🎉</b>
            <br />
            The workflow passes every structural check (trigger, branches, connectivity, reachability).
          </div>
        ) : (
          issues.map((issue, i) => {
            const node = issue.nodeId ? nodes.find((n) => n.id === issue.nodeId) : undefined;
            return (
              <div
                key={i}
                className={`wf-issue wf-issue--${issue.level}`}
                onClick={() => issue.nodeId && focusNode(issue.nodeId)}
              >
                <span className="wf-issue-level">{issue.level === 'error' ? 'ERROR' : 'WARN'}</span>
                <span className="wf-issue-msg">{issue.message}</span>
                {node ? <span className="wf-issue-go">locate ↗</span> : null}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
