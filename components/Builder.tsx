import React, { useEffect, useState } from 'react';

import { loadWorkflow, saveWorkflow } from '../lib/storage';
import { useWorkflowStore } from '../lib/store';
import { sampleWorkflow } from '../lib/templates';
import type { NodeKind, WorkflowFile } from '../lib/types';
import { validateWorkflow } from '../lib/validation';
import Canvas from './Canvas';
import CatalogPicker from './CatalogPicker';
import Inspector from './Inspector';
import IssuesPanel from './IssuesPanel';
import NodePalette from './NodePalette';
import RunConsole from './RunConsole';
import Toolbar from './Toolbar';

function isTyping(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el) return false;
  const tag = el.tagName?.toLowerCase();
  return tag === 'input' || tag === 'textarea' || tag === 'select' || el.isContentEditable;
}

export default function Builder({ workflowId }: { workflowId?: string | null }) {
  const nodes = useWorkflowStore((s) => s.nodes);
  const edges = useWorkflowStore((s) => s.edges);
  const dirty = useWorkflowStore((s) => s.dirty);
  const [picker, setPicker] = useState<NodeKind | null>(null);

  /* -------- hydrate from localStorage or fall back to the demo flow -------- */
  useEffect(() => {
    const store = useWorkflowStore.getState();
    const saved = workflowId ? loadWorkflow<WorkflowFile>(workflowId) : null;
    store.initFromWorkflow(saved ?? sampleWorkflow(workflowId ?? undefined));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workflowId]);

  /* -------- live validation -------- */
  useEffect(() => {
    const store = useWorkflowStore.getState();
    store.setIssues(validateWorkflow(store.nodes, store.edges));
  }, [nodes, edges]);

  /* -------- warn before losing unsaved edits -------- */
  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (useWorkflowStore.getState().dirty) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, []);

  /* -------- keyboard shortcuts -------- */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const store = useWorkflowStore.getState();
      const mod = e.ctrlKey || e.metaKey;

      if (mod && e.key.toLowerCase() === 's') {
        e.preventDefault();
        saveWorkflow(store.save());
        return;
      }
      if (isTyping(e.target)) return;

      if (mod && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        store.undo();
      } else if (mod && (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey))) {
        e.preventDefault();
        store.redo();
      } else if (mod && e.key.toLowerCase() === 'c') {
        store.copySelection();
      } else if (mod && e.key.toLowerCase() === 'v') {
        e.preventDefault();
        store.pasteClipboard();
      } else if (mod && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        const ids = store.selectedNodeIds();
        if (ids.length) store.duplicateNodes(ids);
      } else if (mod && e.key === 'Enter') {
        e.preventDefault();
        void store.run();
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        store.deleteSelection();
      } else if (e.key === 'Escape') {
        store.setActive(null, null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const onImport = (flow: WorkflowFile) => {
    const store = useWorkflowStore.getState();
    store.initFromWorkflow(flow);
    saveWorkflow(store.save());
  };

  return (
    <div className="wf-app">
      <Toolbar onImport={onImport} />
      <div className="wf-body">
        <NodePalette onBrowse={setPicker} />
        <div className="wf-center">
          <Canvas />
          <IssuesPanel />
          <RunConsole />
        </div>
        <Inspector onBrowse={setPicker} />
      </div>
      {picker ? <CatalogPicker kind={picker} onClose={() => setPicker(null)} /> : null}
      {dirty ? <div className="wf-dirty-flag">unsaved changes</div> : null}
      <button
        type="button"
        className="wf-fab"
        title="Add a trigger node to the canvas"
        onClick={() => useWorkflowStore.getState().addNode('trigger')}
      >
        + node
      </button>
    </div>
  );
}
