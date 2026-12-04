import React from 'react';

import { colorHex } from '../lib/colors';
import { catalogFor } from '../lib/catalog';
import { KIND_META, PALETTE_ORDER } from '../lib/templates';
import { useWorkflowStore } from '../lib/store';
import type { NodeKind } from '../lib/types';

/**
 * Left rail. Every entry can be dragged onto the canvas or simply clicked
 * (click drops the node in the centre of the viewport).
 */
export default function NodePalette({ onBrowse }: { onBrowse?: (kind: NodeKind) => void }) {
  const addNode = useWorkflowStore((s) => s.addNode);

  return (
    <aside className="wf-palette">
      <div className="wf-panel-title">Blocks</div>
      <div className="wf-panel-sub">Drag onto the canvas · click to browse templates</div>

      {PALETTE_ORDER.map((kind) => {
        const meta = KIND_META[kind];
        const templates = catalogFor(kind);
        const hasCatalog = templates.length > 0;
        return (
          <button
            key={kind}
            type="button"
            className="wf-palette-item"
            style={{ ['--c' as string]: colorHex(meta.color) }}
            draggable
            aria-label={`${meta.title} block — ${meta.hint}. Drag onto the canvas or click to ${
              hasCatalog ? `browse ${templates.length} templates` : 'add'
            }.`}
            onDragStart={(e) => {
              e.dataTransfer.setData('application/reactflow-kind', kind);
              e.dataTransfer.effectAllowed = 'move';
            }}
            onClick={() => (hasCatalog && onBrowse ? onBrowse(kind) : addNode(kind as NodeKind))}
            title={hasCatalog ? `${meta.hint} — click for ${templates.length} templates` : meta.hint}
          >
            <span className="wf-palette-icon">{meta.icon}</span>
            <span className="wf-palette-text">
              <strong>{meta.title}</strong>
              <em>{hasCatalog ? `${templates.length} templates — click to browse` : meta.hint}</em>
            </span>
            <span className="wf-palette-plus">{hasCatalog ? '▤' : '+'}</span>
          </button>
        );
      })}

      <div className="wf-palette-footer">
        <div className="wf-panel-title">Legend</div>
        <ul className="wf-legend">
          <li>
            <i style={{ background: '#8b5cf6' }} /> trigger starts the run
          </li>
          <li>
            <i style={{ background: '#f59e0b' }} /> condition splits the flow
          </li>
          <li>
            <i style={{ background: '#10b981' }} /> green edge = taken branch
          </li>
          <li>
            <i style={{ background: '#f43f5e' }} /> red edge = not taken
          </li>
        </ul>
      </div>
    </aside>
  );
}
