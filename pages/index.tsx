import Head from 'next/head';
import Link from 'next/link';
import { useEffect, useState } from 'react';

import { deleteWorkflow, listWorkflows, saveWorkflow, StoredWorkflowMeta } from '../lib/storage';
import { blankWorkflow, sampleWorkflow } from '../lib/templates';

export default function Dashboard() {
  const [items, setItems] = useState<StoredWorkflowMeta[]>([]);
  const refresh = () => setItems(listWorkflows());

  useEffect(() => {
    // seed the demo workflow on first visit so the dashboard is never empty
    if (listWorkflows().length === 0) saveWorkflow(sampleWorkflow());
    refresh();
  }, []);

  const create = (kind: 'sample' | 'blank') => {
    const flow = kind === 'sample' ? sampleWorkflow() : blankWorkflow();
    saveWorkflow(flow);
    window.location.href = `/builder/${flow.id}`;
  };

  const remove = (item: StoredWorkflowMeta) => {
    if (window.confirm(`Delete "${item.name}"? This cannot be undone.`)) {
      deleteWorkflow(item.id);
      refresh();
    }
  };

  return (
    <div className="dash">
      <Head>
        <title>Workflow Builder — POC</title>
      </Head>

      <header className="dash-hero">
        <div className="dash-mark">⌁</div>
        <h1>
          Workflow Builder <span>POC</span>
        </h1>
        <p>
          Visual canvas built with <b>Next.js 12</b> + <b>React Flow</b> — triggers, conditions,
          actions, colours, duplication, auto-layout, validation and a simulated run engine.
        </p>
        <div className="dash-actions">
          <button type="button" className="dash-btn dash-btn--primary" onClick={() => create('sample')}>
            + New from demo template
          </button>
          <button type="button" className="dash-btn" onClick={() => create('blank')}>
            + Blank workflow
          </button>
        </div>
      </header>

      <main className="dash-list">
        <h2>Your workflows ({items.length})</h2>
        {items.length === 0 ? (
          <p className="dash-empty">Nothing saved yet — create one above.</p>
        ) : (
          <div className="dash-grid">
            {items.map((item) => (
              <article key={item.id} className="dash-card">
                <div className="dash-card-top">
                  <span className="dash-card-icon">⌁</span>
                  <span className="dash-card-nodes">{item.nodeCount} nodes</span>
                </div>
                <h3>{item.name}</h3>
                <p>{item.description || 'No description'}</p>
                <small>Updated {new Date(item.updatedAt).toLocaleString()}</small>
                <div className="dash-card-actions">
                  <Link href={`/builder/${item.id}`}>
                    <a className="dash-btn dash-btn--primary">Open ▸</a>
                  </Link>
                  <button type="button" className="dash-btn dash-btn--ghost" onClick={() => remove(item)}>
                    Delete
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </main>

      <footer className="dash-foot">
        POC build · everything is stored in your browser (localStorage) · see docs/DEMO_GUIDE.md for
        the walkthrough
      </footer>
    </div>
  );
}
