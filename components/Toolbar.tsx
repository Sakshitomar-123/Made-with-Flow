import React, { useRef, useState } from 'react';

import { saveWorkflow } from '../lib/storage';
import { useWorkflowStore } from '../lib/store';
import type { WorkflowFile } from '../lib/types';

interface Props {
  onImport: (flow: WorkflowFile) => void;
}

export default function Toolbar({ onImport }: Props) {
  const name = useWorkflowStore((s) => s.name);
  const dirty = useWorkflowStore((s) => s.dirty);
  const canUndo = useWorkflowStore((s) => s.past.length > 0);
  const canRedo = useWorkflowStore((s) => s.future.length > 0);
  const running = useWorkflowStore((s) => s.runtime.running);
  const panel = useWorkflowStore((s) => s.panel);
  const issues = useWorkflowStore((s) => s.issues);

  const undo = useWorkflowStore((s) => s.undo);
  const redo = useWorkflowStore((s) => s.redo);
  const save = useWorkflowStore((s) => s.save);
  const run = useWorkflowStore((s) => s.run);
  const stop = useWorkflowStore((s) => s.stop);
  const resetRun = useWorkflowStore((s) => s.resetRun);
  const autoLayout = useWorkflowStore((s) => s.autoLayout);
  const fitView = useWorkflowStore((s) => s.fitView);
  const togglePanel = useWorkflowStore((s) => s.togglePanel);
  const duplicateNodes = useWorkflowStore((s) => s.duplicateNodes);
  const deleteSelection = useWorkflowStore((s) => s.deleteSelection);
  const selectedNodeIds = useWorkflowStore((s) => s.selectedNodeIds);
  const exportJson = useWorkflowStore((s) => s.exportJson);

  const fileRef = useRef<HTMLInputElement>(null);
  const [toast, setToast] = useState<string | null>(null);

  const flash = (t: string) => {
    setToast(t);
    setTimeout(() => setToast(null), 2200);
  };

  const onSave = () => {
    const flow = save();
    try {
      saveWorkflow(flow);
      flash('Saved to this browser ✓');
    } catch {
      flash('Save failed ✕');
    }
  };

  const onExport = () => {
    const json = exportJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${name.replace(/\s+/g, '-').toLowerCase() || 'workflow'}.json`;
    a.click();
    URL.revokeObjectURL(url);
    flash('Workflow exported ✓');
  };

  const onImportFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as WorkflowFile;
        if (!Array.isArray(parsed.nodes)) throw new Error('bad shape');
        onImport(parsed);
        flash('Workflow imported ✓');
      } catch {
        flash('That file is not a valid workflow ✕');
      }
    };
    reader.readAsText(file);
  };

  const duplicateSelection = () => {
    const ids = selectedNodeIds();
    if (!ids.length) return flash('Select one or more nodes first');
    duplicateNodes(ids);
    flash(`Duplicated ${ids.length} node(s)`);
  };

  const errorCount = issues.filter((i) => i.level === 'error').length;

  return (
    <header className="wf-toolbar">
      <div className="wf-toolbar-group">
        <a className="wf-brand" href="/" title="Back to dashboard">
          <span className="wf-brand-mark">⌁</span>
          <span>
            Workflow Builder <em>POC</em>
          </span>
        </a>
        <span className="wf-toolbar-sep" />
        <span className="wf-flow-name">
          {name}
          <i className={dirty ? 'wf-dot wf-dot--dirty' : 'wf-dot'} title={dirty ? 'Unsaved changes' : 'Saved'} />
        </span>
      </div>

      <div className="wf-toolbar-group wf-toolbar-group--center">
        <button type="button" className="wf-tbtn" disabled={!canUndo} onClick={undo} title="Undo (Ctrl+Z)">
          ↶
        </button>
        <button type="button" className="wf-tbtn" disabled={!canRedo} onClick={redo} title="Redo (Ctrl+Y)">
          ↷
        </button>
        <span className="wf-toolbar-sep" />
        <button type="button" className="wf-tbtn" onClick={duplicateSelection} title="Duplicate selection (Ctrl+D)">
          ⧉ dup
        </button>
        <button type="button" className="wf-tbtn wf-tbtn--danger" onClick={deleteSelection} title="Delete selection (Del)">
          ✕ del
        </button>
        <span className="wf-toolbar-sep" />
        <button type="button" className="wf-tbtn" onClick={autoLayout} title="Auto-arrange the graph">
          ⬈ layout
        </button>
        <button type="button" className="wf-tbtn" onClick={() => fitView()} title="Fit view">
          ⊡ fit
        </button>
        <button
          type="button"
          className={`wf-tbtn ${panel.issues ? 'is-active' : ''}`}
          onClick={() => togglePanel('issues')}
          title="Validate the workflow"
        >
          ⚑ issues
          {issues.length ? (
            <span className={`wf-badge ${errorCount ? 'is-error' : ''}`}>{issues.length}</span>
          ) : null}
        </button>
        <button
          type="button"
          className={`wf-tbtn ${panel.logs ? 'is-active' : ''}`}
          onClick={() => togglePanel('logs')}
          title="Run console"
        >
          ▸ logs
        </button>
      </div>

      <div className="wf-toolbar-group wf-toolbar-group--right">
        {running ? (
          <button type="button" className="wf-tbtn wf-tbtn--stop" onClick={stop}>
            ■ Stop
          </button>
        ) : (
          <button type="button" className="wf-tbtn wf-tbtn--run" onClick={() => void run()} title="Simulate run (Ctrl+Enter)">
            ▶ Run
          </button>
        )}
        <button type="button" className="wf-tbtn" onClick={resetRun} title="Clear statuses & logs">
          ⟲ reset
        </button>
        <span className="wf-toolbar-sep" />
        <button type="button" className="wf-tbtn" onClick={onSave} title="Save to browser (Ctrl+S)">
          💾 save
        </button>
        <button type="button" className="wf-tbtn" onClick={onExport} title="Download JSON">
          ⇩ export
        </button>
        <button type="button" className="wf-tbtn" onClick={() => fileRef.current?.click()} title="Upload JSON">
          ⇧ import
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onImportFile(f);
            e.target.value = '';
          }}
        />
      </div>

      {toast ? <div className="wf-toast">{toast}</div> : null}
    </header>
  );
}
