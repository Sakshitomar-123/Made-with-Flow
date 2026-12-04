import React, { useEffect, useMemo, useRef, useState } from 'react';

import { catalogFor, CatalogItem } from '../lib/catalog';
import { colorHex } from '../lib/colors';
import { KIND_META } from '../lib/templates';
import { useWorkflowStore } from '../lib/store';
import type { NodeKind } from '../lib/types';

interface Props {
  kind: NodeKind;
  /** called after the template was applied so the builder can close the modal */
  onClose: () => void;
}

/**
 * Searchable template catalogue shown when the user clicks a block that has
 * ready-made templates (triggers, actions, conditions, notifications, delays).
 * Picking an item either creates a pre-configured node or re-configures the
 * currently selected node of the same kind.
 */
export default function CatalogPicker({ kind, onClose }: Props) {
  const meta = KIND_META[kind];
  const items = catalogFor(kind);
  const applyCatalogItem = useWorkflowStore((s) => s.applyCatalogItem);
  const activeNodeId = useWorkflowStore((s) => s.activeNodeId);
  const nodes = useWorkflowStore((s) => s.nodes);
  const [query, setQuery] = useState('');
  const listRef = useRef<HTMLDivElement>(null);

  const selectedNode = nodes.find((n) => n.id === activeNodeId);
  const willReplace = !!selectedNode && selectedNode.type === kind;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter((i) =>
      `${i.name} ${i.description} ${i.config.eventType ?? ''}`.toLowerCase().includes(q),
    );
  }, [items, query]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  const pick = (item: CatalogItem) => {
    applyCatalogItem(item);
    onClose();
  };

  return (
    <div className="wf-modal-backdrop" onMouseDown={onClose} role="presentation">
      <div
        className="wf-modal"
        role="dialog"
        aria-modal="true"
        aria-label={`${meta.title} templates`}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <header className="wf-modal-head">
          <span
            className="wf-modal-icon"
            style={{ ['--c' as string]: colorHex(meta.color) }}
          >
            {meta.icon}
          </span>
          <div>
            <h2>
              {meta.title}s <span className="wf-modal-count">{items.length} templates</span>
            </h2>
            <p>
              {willReplace
                ? `Re-configures "${selectedNode?.data.label}"`
                : 'Pick one — a ready-made node is added to the canvas'}
            </p>
          </div>
          <button type="button" className="wf-modal-close" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </header>

        <div className="wf-modal-search">
          <span>⌕</span>
          <input
            autoFocus
            placeholder={`Search ${meta.title.toLowerCase()}s… (e.g. "${items[0]?.name ?? ''}")`}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && filtered[0]) pick(filtered[0]);
            }}
          />
          <em>{filtered.length}</em>
        </div>

        <div className="wf-modal-list" ref={listRef}>
          {filtered.length === 0 ? (
            <div className="wf-modal-empty">
              Nothing matches “{query}”. Try another keyword or press Escape.
            </div>
          ) : (
            filtered.map((item) => (
              <button
                key={item.id}
                type="button"
                className="wf-modal-item"
                onClick={() => pick(item)}
                style={{ ['--c' as string]: colorHex(item.color) }}
              >
                <span className="wf-modal-item-icon">{item.icon}</span>
                <span className="wf-modal-item-text">
                  <strong>{item.name}</strong>
                  <em>{item.description}</em>
                </span>
                <span className="wf-modal-item-meta">
                  {item.kind === 'condition' ? (
                    <em className="wf-modal-tags">
                      {(item.branches ?? []).map((b) => b.label).join(' / ')}
                    </em>
                  ) : item.kind === 'action' ? (
                    <em className="wf-modal-tags">
                      {item.config.method} {String(item.config.url ?? '').replace(/^https?:\/\//, '').split('/')[0]}
                    </em>
                  ) : item.kind === 'trigger' ? (
                    <em className="wf-modal-tags">{item.config.eventType}</em>
                  ) : null}
                  <span className="wf-modal-arrow">＋</span>
                </span>
              </button>
            ))
          )}
        </div>

        <footer className="wf-modal-foot">
          <span>
            <b>Enter</b> picks the first result · <b>Esc</b> closes
          </span>
          <span>
            {willReplace ? 'Selected node will be re-configured' : 'New node lands in the canvas centre'}
          </span>
        </footer>
      </div>
    </div>
  );
}
