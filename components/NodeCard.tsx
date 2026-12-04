import React, { memo, useEffect, useRef, useState } from 'react';
import { Handle, NodeProps, Position, useUpdateNodeInternals } from 'reactflow';

import { colorHex, NODE_COLORS } from '../lib/colors';
import { conditionSummary, getClauses, hasBranchRules, ruleSummary } from '../lib/conditions';
import { KIND_META } from '../lib/templates';
import { useWorkflowStore } from '../lib/store';
import { normalizeShape } from '../lib/types';
import type { NodeKind, WorkflowNodeData } from '../lib/types';

type Props = NodeProps<WorkflowNodeData>;

function subtitle(kind: string, data: WorkflowNodeData): string {
  const c = data.config;
  switch (kind) {
    case 'trigger':
      return `${c.eventType ?? 'Webhook'} · ${c.schedule ?? ''}`;
    case 'condition': {
      const clauses = getClauses(c);
      const routes = (data.branches ?? []).filter((b) => b.rule && b.rule.clauses.length > 0);
      if (routes.length > 0) {
        return `${routes.length}-way switch · first match wins`.slice(0, 64);
      }
      const summary = conditionSummary(c);
      const head = clauses.length > 1 ? `${clauses.length} conditions · ` : '';
      return `${head}${summary}`.slice(0, 64);
    }
    case 'action':
      return `${c.method ?? 'POST'} ${String(c.url ?? '').replace(/^https?:\/\//, '').slice(0, 34)}`;
    case 'delay':
      return `Wait ${c.duration ?? 0} ${c.unit ?? 'minutes'}`;
    case 'transform':
      return String(c.expression ?? '').slice(0, 42);
    case 'notify':
      return `${c.channel ?? 'Slack'} → ${c.recipient ?? '#general'}`;
    case 'end':
      return c.outcome ?? 'Completed';
    default:
      return '';
  }
}

const STATUS_LABEL: Record<string, string> = {
  pending: 'queued',
  running: 'running',
  success: 'done',
  error: 'failed',
  skipped: 'skipped',
};

/** Shapes drawn with a clip-path layer (background silhouette). */
const CLIP_SHAPES = new Set([
  'rhombus',
  'triangle',
  'hexagon',
  'parallelogram',
  'chevron',
]);

/**
 * Where the clip-path silhouette meets the node box at a given height.
 *
 * `t` is the vertical position in % of the node height; the return value is
 * the horizontal inset (in % of width, or px for the chevron) from the
 * requested side. Edges then leave the node *on the visible outline*
 * (e.g. the rhombus edge) instead of from a detached dot on the bounding
 * box. Returns null for plain rounded shapes → React Flow's default
 * right: -4px / left: -4px anchoring is kept.
 */
function silhouetteInset(shape: string, side: 'left' | 'right', t: number): string | null {
  switch (shape) {
    case 'rhombus':
      // (0.5,0)→(1,0.5)→(0.5,1): x = 0.5 + y (right) / |0.5 − y| (left)
      return `${Math.abs(50 - t)}%`;
    case 'triangle':
      // (0.5,0)→(1,1): x = 0.5 + 0.5y
      return `${50 - t / 2}%`;
    case 'hexagon':
      // (0.91,0)→(1,0.5)→(0.91,1): 9% sloped shoulders
      return `${Math.abs(9 - 0.18 * t)}%`;
    case 'parallelogram':
      return side === 'right'
        ? `${0.14 * t}%` // (1,0)→(0.86,1)
        : `${14 - 0.14 * t}%`; // (0.14,0)→(0,1)
    case 'chevron':
      // right point is 22px in from the edge at top/bottom, flush at mid
      if (side === 'right') return `${Math.abs(22 - 0.44 * t)}px`;
      return `${t <= 50 ? 0.44 * t : 44 - 0.44 * t}px`;
    default:
      return null;
  }
}

/** Inline style that pins a handle onto the silhouette (or nothing → default). */
function silhouetteStyle(
  shape: string,
  isClip: boolean,
  side: 'left' | 'right',
  t: number,
): React.CSSProperties {
  if (!isClip) return {};
  const inset = silhouetteInset(shape, side, t);
  if (!inset) return {};
  // centre the 13px handle on the outline
  return { [side]: `calc(${inset} - 6.5px)` } as React.CSSProperties;
}

function NodeCard({ id, data, selected, type }: Props) {
  const [colorOpen, setColorOpen] = useState(false);
  const duplicate = useWorkflowStore((s) => s.duplicateNodes);
  const deleteElements = useWorkflowStore((s) => s.deleteElements);
  const setNodeColor = useWorkflowStore((s) => s.setNodeColor);
  const setActive = useWorkflowStore((s) => s.setActive);
  const wrapper = useRef<HTMLDivElement>(null);

  const kind = (type ?? data.kind) as NodeKind;
  const meta = KIND_META[kind];
  const color = colorHex(data.color);
  const branches = data.branches ?? [];
  const status = data.status ?? 'idle';
  const switchMode = hasBranchRules(branches);
  const shape = normalizeShape(data.shape, meta.shape);
  const isClip = CLIP_SHAPES.has(shape);
  const updateNodeInternals = useUpdateNodeInternals();

  // handle positions follow the silhouette (shape) and branch count — let
  // React Flow re-measure so edges start/end exactly on the outline
  useEffect(() => {
    updateNodeInternals(id);
  }, [id, updateNodeInternals, branches.length, shape]);

  useEffect(() => {
    if (!colorOpen) return;
    const close = (e: MouseEvent) => {
      if (wrapper.current && !wrapper.current.contains(e.target as Node)) setColorOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [colorOpen]);

  return (
    <div
      ref={wrapper}
      className={`wf-node wf-node--${kind} wf-shape--${shape} ${
        isClip ? 'wf-node--clip' : ''
      } ${selected ? 'is-selected' : ''}`}
      style={{ ['--c' as string]: color }}
      data-status={status}
      onContextMenu={(e) => {
        e.preventDefault();
        setActive(id, null);
      }}
    >
      {isClip ? <div className="wf-node-shape" aria-hidden /> : null}
      <Handle
        type="target"
        position={Position.Left}
        id="in"
        className="wf-handle wf-handle--in"
        style={silhouetteStyle(shape, isClip, 'left', 50)}
      />

      <div className="wf-node-accent" />

      <header className="wf-node-head">
        <span className="wf-node-icon">{data.icon ?? meta.icon}</span>
        <span className="wf-node-kind">{meta.title}</span>
        <span className={`wf-node-status wf-node-status--${status}`}>
          {status !== 'idle' ? STATUS_LABEL[status] : ''}
        </span>
      </header>

      <div className="wf-node-title" title={data.label}>
        {data.label}
      </div>
      <div className="wf-node-sub" title={subtitle(kind, data)}>
        {subtitle(kind, data)}
      </div>

      {data.description ? <div className="wf-node-desc">{data.description}</div> : null}

      {kind === 'condition' ? (
        <div className="wf-branch-pills">
          {branches.map((b, i) => (
            <span
              key={b.id}
              className="wf-pill"
              style={{ ['--c' as string]: colorHex(b.color) }}
              title={switchMode ? ruleSummary(b.rule) : i === 0 ? 'true path' : 'false path'}
            >
              <i className="wf-pill-dot" />
              {b.label}
              <em>
                {switchMode
                  ? ruleSummary(b.rule)
                  : i === 0
                  ? 'true'
                  : i === 1
                  ? 'false'
                  : ''}
              </em>
            </span>
          ))}
        </div>
      ) : null}

      <div className="wf-node-actions">
        <button
          type="button"
          title="Duplicate node"
          onClick={(e) => {
            e.stopPropagation();
            duplicate([id]);
          }}
        >
          ⧉
        </button>
        <button
          type="button"
          title="Change colour"
          onClick={(e) => {
            e.stopPropagation();
            setColorOpen((v) => !v);
          }}
          className="wf-swatch-btn"
        >
          <span className="wf-swatch" style={{ background: color }} />
        </button>
        <button
          type="button"
          title="Delete node"
          className="wf-danger"
          onClick={(e) => {
            e.stopPropagation();
            deleteElements([id], []);
          }}
        >
          ✕
        </button>
      </div>

      {colorOpen ? (
        <div className="wf-color-pop" onClick={(e) => e.stopPropagation()}>
          <div className="wf-color-pop-title">Node colour</div>
          <div className="wf-color-grid">
            {NODE_COLORS.map((c) => (
              <button
                key={c.id}
                type="button"
                title={c.name}
                className="wf-color-dot"
                style={{ background: c.hex }}
                onClick={(e) => {
                  e.stopPropagation();
                  setNodeColor(id, c.hex);
                  setColorOpen(false);
                }}
              />
            ))}
          </div>
          <button type="button" className="wf-color-reset" onClick={() => setColorOpen(false)}>
            Close
          </button>
        </div>
      ) : null}

      {/* conditional / multi-branch source handles */}
      {kind === 'condition' ? (
        branches.length ? (
          branches.map((b, i) => {
            const t = ((i + 1) / (branches.length + 1)) * 100;
            return (
              <Handle
                key={b.id}
                type="source"
                position={Position.Right}
                id={b.id}
                className="wf-handle wf-handle--branch"
                style={{
                  top: `${t}%`,
                  ...silhouetteStyle(shape, isClip, 'right', t),
                  ['--hc' as string]: colorHex(b.color),
                }}
              />
            );
          })
        ) : null
      ) : kind === 'end' ? null : (
        <Handle
          type="source"
          position={Position.Right}
          id="out"
          className="wf-handle wf-handle--out"
          style={silhouetteStyle(shape, isClip, 'right', 50)}
        />
      )}
    </div>
  );
}

export default memo(NodeCard);
