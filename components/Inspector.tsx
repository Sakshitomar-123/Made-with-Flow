import React, { useEffect, useState } from 'react';

import { colorHex, NODE_COLORS } from '../lib/colors';
import { catalogFor } from '../lib/catalog';
import {
  collectPaths,
  getClauses,
  OPERATORS,
  OPERATOR_LABELS,
  ruleSummary,
} from '../lib/conditions';
import { nanoid } from '../lib/id';
import { KIND_META, SHAPE_OPTIONS } from '../lib/templates';
import { useWorkflowStore } from '../lib/store';
import { normalizeShape } from '../lib/types';
import type { Branch, BranchRule, ConditionClause, NodeKind, NodeShape, WFNode } from '../lib/types';

/**
 * Field suggestions for condition clauses = every dot-path found in
 *   1. the workflow test data,
 *   2. each trigger node's JSON payload (so "department", "designation"… show up
 *      the moment an "Add Employee" trigger exists),
 *   3. fields already used by other condition nodes.
 */
function collectSuggestionFields(
  nodes: WFNode[],
  sampleData: Record<string, unknown>,
  excludeNodeId: string,
): string[] {
  const set = new Set<string>();
  collectPaths(sampleData).forEach((p) => set.add(p));
  nodes.forEach((n) => {
    if (n.type === 'trigger') {
      const raw = n.data.config.payload;
      if (raw) {
        try {
          collectPaths(JSON.parse(raw)).forEach((p) => set.add(p));
        } catch {
          /* payload is not valid JSON — ignore */
        }
      }
      if (n.data.config.eventType) {
        set.add(`trigger.${n.data.config.eventType.replace(/\s+/g, '_').toLowerCase()}`);
      }
    }
    if (n.type === 'condition' && n.id !== excludeNodeId) {
      getClauses(n.data.config).forEach((c) => c.field && set.add(c.field));
    }
  });
  return Array.from(set).sort();
}

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="wf-field">
      <span className="wf-field-label">
        {label}
        {hint ? <em>{hint}</em> : null}
      </span>
      {children}
    </label>
  );
}

function ColorRow({ value, onPick }: { value: string; onPick: (hex: string) => void }) {
  return (
    <div className="wf-color-grid wf-color-grid--full">
      {NODE_COLORS.map((c) => (
        <button
          key={c.id}
          type="button"
          title={`${c.name} (${c.hex})`}
          className={`wf-color-dot ${value?.toLowerCase() === c.hex ? 'is-active' : ''}`}
          style={{ background: c.hex }}
          onClick={() => onPick(c.hex)}
        />
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */

export default function Inspector({ onBrowse }: { onBrowse?: (kind: NodeKind) => void }) {
  const nodes = useWorkflowStore((s) => s.nodes);
  const edges = useWorkflowStore((s) => s.edges);
  const sampleData = useWorkflowStore((s) => s.sampleData);
  const activeNodeId = useWorkflowStore((s) => s.activeNodeId);
  const activeEdgeId = useWorkflowStore((s) => s.activeEdgeId);
  const updateNode = useWorkflowStore((s) => s.updateNode);
  const updateNodeConfig = useWorkflowStore((s) => s.updateNodeConfig);
  const setNodeColor = useWorkflowStore((s) => s.setNodeColor);
  const addBranch = useWorkflowStore((s) => s.addBranch);
  const updateBranch = useWorkflowStore((s) => s.updateBranch);
  const removeBranch = useWorkflowStore((s) => s.removeBranch);
  const duplicateNodes = useWorkflowStore((s) => s.duplicateNodes);
  const deleteElements = useWorkflowStore((s) => s.deleteElements);
  const updateEdgeData = useWorkflowStore((s) => s.updateEdgeData);

  const activeNode = nodes.find((n) => n.id === activeNodeId) ?? null;
  const activeEdge = edges.find((e) => e.id === activeEdgeId) ?? null;

  if (activeEdge) {
    const color = colorHex(activeEdge.data?.color ?? '#64748b');
    return (
      <aside className="wf-inspector">
        <div className="wf-panel-title">Connection</div>
        <div className="wf-panel-sub">Edge settings</div>

        <Field label="Label" hint="shown on the canvas">
          <input
            className="wf-input"
            value={activeEdge.data?.label ?? ''}
            placeholder="e.g. True / approved / retry"
            onChange={(e) => updateEdgeData(activeEdge.id, { label: e.target.value }, true)}
          />
        </Field>

        <Field label="Colour">
          <ColorRow
            value={color}
            onPick={(hex) => updateEdgeData(activeEdge.id, { color: hex })}
          />
        </Field>

        <Field label="Style">
          <div className="wf-inline">
            <label className="wf-check">
              <input
                type="checkbox"
                checked={!!activeEdge.data?.animated}
                onChange={(e) => updateEdgeData(activeEdge.id, { animated: e.target.checked })}
              />
              Always animated
            </label>
          </div>
        </Field>

        <div className="wf-meta-grid">
          <span>From</span>
          <b>{nodes.find((n) => n.id === activeEdge.source)?.data.label ?? activeEdge.source}</b>
          <span>Handle</span>
          <b>{activeEdge.sourceHandle ?? 'out'}</b>
          <span>To</span>
          <b>{nodes.find((n) => n.id === activeEdge.target)?.data.label ?? activeEdge.target}</b>
        </div>

        <button
          type="button"
          className="wf-btn wf-btn--danger wf-btn--block"
          onClick={() => deleteElements([], [activeEdge.id])}
        >
          Delete connection
        </button>
      </aside>
    );
  }

  if (!activeNode) return <WorkflowSettings />;

  const meta = KIND_META[activeNode.type ?? activeNode.data.kind];
  const cfg = activeNode.data.config;
  const branches = activeNode.data.branches ?? [];

  /* ---- multi-clause condition helpers ---- */
  const clauses = getClauses(cfg);
  const suggestions = collectSuggestionFields(nodes, sampleData, activeNode.id);

  const writeClauses = (next: ConditionClause[]) => {
    // keep legacy single-condition fields in sync so old readers still work
    updateNodeConfig(
      activeNode.id,
      {
        clauses: next,
        field: next[0]?.field ?? '',
        operator: next[0]?.operator ?? '==',
        value: next[0]?.value ?? '',
      },
      false,
    );
  };
  const updateClause = (clauseId: string, patch: Partial<ConditionClause>) =>
    writeClauses(clauses.map((c) => (c.id === clauseId ? { ...c, ...patch } : c)));
  const addClause = () =>
    writeClauses([
      ...clauses,
      { id: nanoid('cl_'), field: '', operator: '>=', value: '' },
    ]);
  const removeClause = (clauseId: string) =>
    writeClauses(clauses.filter((c) => c.id !== clauseId));

  /* ---- per-branch rules (multi-way switch) ---- */
  const switchMode = branches.some((b) => b.rule && b.rule.clauses.length > 0);
  const emptyRule = (rule?: BranchRule): BranchRule => ({
    combine: rule?.combine ?? 'AND',
    clauses: rule?.clauses ?? [],
  });
  const writeBranchRule = (branchId: string, rule: BranchRule | null) =>
    updateBranch(activeNode.id, branchId, { rule });
  const patchRuleClause = (
    branch: Branch,
    clauseId: string,
    patch: Partial<ConditionClause>,
  ): BranchRule => ({
    combine: branch.rule?.combine ?? 'AND',
    clauses: (branch.rule?.clauses ?? []).map((c) => (c.id === clauseId ? { ...c, ...patch } : c)),
  });

  return (
    <aside className="wf-inspector">
      <div className="wf-inspector-head">
        <span className="wf-inspector-icon" style={{ background: colorHex(activeNode.data.color) }}>
          {activeNode.data.icon ?? meta.icon}
        </span>
        <div>
          <div className="wf-panel-title">{meta.title} node</div>
          <div className="wf-panel-sub">{activeNode.id.slice(0, 14)}…</div>
        </div>
      </div>

      {onBrowse && catalogFor(activeNode.type ?? activeNode.data.kind).length > 0 ? (
        <button
          type="button"
          className="wf-btn wf-btn--block wf-btn--browse"
          onClick={() => onBrowse(activeNode.type ?? activeNode.data.kind)}
        >
          ▤ Browse {meta.title.toLowerCase()} templates (
          {catalogFor(activeNode.type ?? activeNode.data.kind).length}) — replace this step
        </button>
      ) : null}

      <Field label="Name">
        <input
          className="wf-input"
          value={activeNode.data.label}
          onChange={(e) => updateNode(activeNode.id, { label: e.target.value }, true)}
        />
      </Field>
      <Field label="Description">
        <textarea
          className="wf-input wf-textarea"
          rows={2}
          value={activeNode.data.description}
          placeholder="What does this step do?"
          onChange={(e) => updateNode(activeNode.id, { description: e.target.value }, true)}
        />
      </Field>

      <Field label="Colour" hint="flows to connected edges">
        <ColorRow value={colorHex(activeNode.data.color)} onPick={(hex) => setNodeColor(activeNode.id, hex)} />
      </Field>

      {/* ------------- shape picker (any node kind) ------------- */}
      <div className="wf-subhead">
        <span>Shape</span>
        <span className="wf-note-inline">silhouette on the canvas</span>
      </div>
      <div className="wf-shape-grid" role="radiogroup" aria-label="Node shape">
        {SHAPE_OPTIONS.map((opt) => {
          const active = normalizeShape(activeNode.data.shape, meta.shape) === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              role="radio"
              aria-checked={active}
              title={opt.label}
              className={`wf-shape-swatch ${active ? 'is-active' : ''}`}
              onClick={() => updateNode(activeNode.id, { shape: opt.id as NodeShape })}
            >
              <span
                className={`wf-shape-preview wf-shape--${opt.id}`}
                style={{ ['--c' as string]: colorHex(activeNode.data.color) }}
              />
              <em>{opt.label}</em>
            </button>
          );
        })}
      </div>

      {/* ------------- trigger ------------- */}
      {activeNode.type === 'trigger' ? (
        <>
          <Field label="Event type">
            <select
              className="wf-input"
              value={cfg.eventType}
              onChange={(e) => updateNodeConfig(activeNode.id, { eventType: e.target.value })}
            >
              {['Webhook', 'Schedule', 'Form Submit', 'Record Created', 'Manual'].map((o) => (
                <option key={o}>{o}</option>
              ))}
            </select>
          </Field>
          <Field label="Source / schedule">
            <input
              className="wf-input"
              value={cfg.schedule ?? ''}
              onChange={(e) => updateNodeConfig(activeNode.id, { schedule: e.target.value }, true)}
            />
          </Field>
        </>
      ) : null}

      {/* ------------- condition (multi-clause) ------------- */}
      {activeNode.type === 'condition' ? (
        <>
          <Field label="Match" hint="ALL = every clause · ANY = at least one">
            <select
              className="wf-input"
              value={cfg.combine ?? 'AND'}
              onChange={(e) =>
                updateNodeConfig(activeNode.id, {
                  combine: e.target.value as 'AND' | 'OR',
                })
              }
            >
              <option value="AND">ALL of the conditions below (AND)</option>
              <option value="OR">ANY of the conditions below (OR)</option>
            </select>
          </Field>

          <div className="wf-subhead">
            <span>Conditions ({clauses.length})</span>
            <button type="button" className="wf-btn wf-btn--mini" onClick={addClause}>
              + Add condition
            </button>
          </div>

          <div className="wf-clause-list">
            {clauses.map((c, i) => (
              <div key={c.id} className="wf-clause">
                <div className="wf-clause-head">
                  <em>#{i + 1}</em>
                  {clauses.length > 1 ? (
                    <button
                      type="button"
                      className="wf-mini-danger"
                      title="Remove this condition"
                      onClick={() => removeClause(c.id)}
                    >
                      ✕
                    </button>
                  ) : null}
                </div>
                <input
                  className="wf-input wf-input--sm"
                  list="wf-field-suggestions"
                  value={c.field}
                  placeholder="e.g. employee.department"
                  title="Pick a field from the trigger payload / test data, or type a dot path"
                  onChange={(e) => updateClause(c.id, { field: e.target.value })}
                />
                <div className="wf-clause-row">
                  <select
                    className="wf-input wf-input--sm"
                    value={c.operator}
                    onChange={(e) => updateClause(c.id, { operator: e.target.value })}
                  >
                    {OPERATORS.map((o) => (
                      <option key={o} value={o}>
                        {o} {OPERATOR_LABELS[o] ? `(${OPERATOR_LABELS[o]})` : ''}
                      </option>
                    ))}
                  </select>
                  <input
                    className="wf-input wf-input--sm"
                    value={c.value}
                    disabled={c.operator === 'exists' || c.operator === 'isTrue'}
                    placeholder={c.operator === 'exists' || c.operator === 'isTrue' ? '—' : 'value'}
                    onChange={(e) => updateClause(c.id, { value: e.target.value })}
                  />
                </div>
              </div>
            ))}
          </div>

          {suggestions.length > 0 ? (
            <p className="wf-note">
              Fields available from the trigger payload &amp; test data (click a field box and pick
              from the dropdown): <b>{suggestions.slice(0, 6).join(', ')}</b>
              {suggestions.length > 6 ? ` +${suggestions.length - 6} more…` : ''}
            </p>
          ) : null}

          <datalist id="wf-field-suggestions">
            {suggestions.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>

          <div className="wf-subhead">
            <span>Branches ({branches.length})</span>
            <button type="button" className="wf-btn wf-btn--mini" onClick={() => addBranch(activeNode.id)}>
              + Add
            </button>
          </div>
          <div className="wf-branch-list">
            {branches.map((b, i) => (
              <div key={b.id} className="wf-branch-card">
                <div className="wf-branch-row">
                  <span
                    className="wf-color-dot"
                    style={{ background: colorHex(b.color) }}
                    title="Cycle colour"
                    onClick={() => {
                      const idx = NODE_COLORS.findIndex((c) => c.hex === colorHex(b.color));
                      const next = NODE_COLORS[(idx + 1) % NODE_COLORS.length];
                      updateBranch(activeNode.id, b.id, { color: next.hex });
                    }}
                  />
                  <input
                    className="wf-input wf-input--sm"
                    value={b.label}
                    onChange={(e) => updateBranch(activeNode.id, b.id, { label: e.target.value })}
                  />
                  <em className="wf-branch-tag">
                    {b.rule && b.rule.clauses.length > 0
                      ? 'rule'
                      : switchMode
                      ? 'else'
                      : i === 0
                      ? 'if true'
                      : i === 1
                      ? 'if false'
                      : 'extra'}
                  </em>
                  <button
                    type="button"
                    className={`wf-mini-danger ${b.rule ? '' : 'is-hidden'}`}
                    title="Clear this rule (branch becomes the else path)"
                    onClick={() => updateBranch(activeNode.id, b.id, { rule: null })}
                  >
                    ⌫
                  </button>
                  {branches.length > 2 ? (
                    <button
                      type="button"
                      className="wf-mini-danger"
                      onClick={() => removeBranch(activeNode.id, b.id)}
                      title="Remove branch"
                    >
                      ✕
                    </button>
                  ) : null}
                </div>

                {/* per-branch rule (multi-way switch) */}
                <div className="wf-branch-rule">
                  <div className="wf-clause-head">
                    <em>{b.rule && b.rule.clauses.length > 0 ? ruleSummary(b.rule) : 'no rule — used as else'}</em>
                    {b.rule && b.rule.clauses.length > 0 ? (
                      <select
                        className="wf-input wf-input--xs"
                        value={b.rule.combine ?? 'AND'}
                        onChange={(e) =>
                          writeBranchRule(b.id, {
                            ...emptyRule(b.rule),
                            combine: e.target.value as 'AND' | 'OR',
                          })
                        }
                      >
                        <option value="AND">match ALL</option>
                        <option value="OR">match ANY</option>
                      </select>
                    ) : null}
                  </div>

                  {(b.rule?.clauses ?? []).map((c, ci) => (
                    <div key={c.id} className="wf-clause-row">
                      <input
                        className="wf-input wf-input--sm"
                        list="wf-field-suggestions"
                        value={c.field}
                        placeholder="field, e.g. score"
                        onChange={(e) => writeBranchRule(b.id, patchRuleClause(b, c.id, { field: e.target.value }))}
                      />
                      <select
                        className="wf-input wf-input--sm"
                        value={c.operator}
                        onChange={(e) => writeBranchRule(b.id, patchRuleClause(b, c.id, { operator: e.target.value }))}
                      >
                        {OPERATORS.map((o) => (
                          <option key={o} value={o}>
                            {o}
                          </option>
                        ))}
                      </select>
                      <input
                        className="wf-input wf-input--sm"
                        value={c.value}
                        disabled={c.operator === 'exists' || c.operator === 'isTrue'}
                        placeholder="value"
                        onChange={(e) => writeBranchRule(b.id, patchRuleClause(b, c.id, { value: e.target.value }))}
                      />
                      <button
                        type="button"
                        className="wf-mini-danger"
                        title="Remove clause"
                        onClick={() =>
                          writeBranchRule(b.id, {
                            ...emptyRule(b.rule),
                            clauses: (b.rule?.clauses ?? []).filter((x) => x.id !== c.id),
                          })
                        }
                      >
                        ✕
                      </button>
                    </div>
                  ))}

                  <div className="wf-branch-rule-actions">
                    <button
                      type="button"
                      className="wf-btn wf-btn--mini"
                      onClick={() =>
                        writeBranchRule(b.id, {
                          combine: b.rule?.combine ?? 'AND',
                          clauses: [
                            ...(b.rule?.clauses ?? []),
                            { id: nanoid('cl_'), field: '', operator: '>', value: '' },
                          ],
                        })
                      }
                    >
                      + Add condition
                    </button>
                    {!b.rule || b.rule.clauses.length === 0 ? (
                      <button
                        type="button"
                        className="wf-btn wf-btn--mini"
                        onClick={() =>
                          writeBranchRule(b.id, {
                            combine: 'AND',
                            clauses: [{ id: nanoid('cl_'), field: '', operator: '>', value: '' }],
                          })
                        }
                      >
                        ➕ Make this a rule branch
                      </button>
                    ) : null}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {switchMode ? (
            <p className="wf-note">
              <b>Multi-way switch:</b> rules are checked top-to-bottom against the test data, first
              match wins. A branch without a rule is the <b>else</b> path. e.g. <code>&lt; 20</code> ·{' '}
              <code>&gt;= 20 AND &lt;= 40</code> · <code>&gt; 40 AND &lt;= 70</code> · else.
            </p>
          ) : (
            <p className="wf-note">
              At run time the first branch is taken when the expression is <b>true</b>, the second when
              it is <b>false</b>. Give any branch its own rule to turn this into a multi-way switch.
            </p>
          )}
        </>
      ) : null}

      {/* ------------- action ------------- */}
      {activeNode.type === 'action' ? (
        <>
          <div className="wf-two-col">
            <Field label="Method">
              <select
                className="wf-input"
                value={cfg.method}
                onChange={(e) => updateNodeConfig(activeNode.id, { method: e.target.value })}
              >
                {['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
            </Field>
            <Field label="Retries">
              <label className="wf-check">
                <input
                  type="checkbox"
                  checked={!!cfg.retries}
                  onChange={(e) => updateNodeConfig(activeNode.id, { retries: e.target.checked })}
                />
                retry on failure
              </label>
            </Field>
          </div>
          <Field label="Endpoint URL">
            <input
              className="wf-input"
              value={cfg.url ?? ''}
              onChange={(e) => updateNodeConfig(activeNode.id, { url: e.target.value }, true)}
            />
          </Field>
          <Field label="Body (JSON)">
            <textarea
              className="wf-input wf-textarea wf-mono"
              rows={5}
              value={cfg.payload ?? ''}
              onChange={(e) => updateNodeConfig(activeNode.id, { payload: e.target.value }, true)}
            />
          </Field>
        </>
      ) : null}

      {/* ------------- delay ------------- */}
      {activeNode.type === 'delay' ? (
        <div className="wf-two-col">
          <Field label="Duration">
            <input
              type="number"
              min={0}
              className="wf-input"
              value={cfg.duration ?? 0}
              onChange={(e) => updateNodeConfig(activeNode.id, { duration: Number(e.target.value) })}
            />
          </Field>
          <Field label="Unit">
            <select
              className="wf-input"
              value={cfg.unit}
              onChange={(e) =>
                updateNodeConfig(activeNode.id, { unit: e.target.value as 'seconds' | 'minutes' | 'hours' })
              }
            >
              <option value="seconds">seconds</option>
              <option value="minutes">minutes</option>
              <option value="hours">hours</option>
            </select>
          </Field>
        </div>
      ) : null}

      {/* ------------- transform ------------- */}
      {activeNode.type === 'transform' ? (
        <Field label="Mapping expression">
          <textarea
            className="wf-input wf-textarea wf-mono"
            rows={6}
            value={cfg.expression ?? ''}
            onChange={(e) => updateNodeConfig(activeNode.id, { expression: e.target.value }, true)}
          />
        </Field>
      ) : null}

      {/* ------------- notify ------------- */}
      {activeNode.type === 'notify' ? (
        <>
          <div className="wf-two-col">
            <Field label="Channel">
              <select
                className="wf-input"
                value={cfg.channel}
                onChange={(e) => updateNodeConfig(activeNode.id, { channel: e.target.value })}
              >
                {['Slack', 'Email', 'SMS', 'Teams', 'Webhook'].map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </Field>
            <Field label="Target">
              <input
                className="wf-input"
                value={cfg.recipient ?? ''}
                onChange={(e) => updateNodeConfig(activeNode.id, { recipient: e.target.value }, true)}
              />
            </Field>
          </div>
          <Field label="Message">
            <textarea
              className="wf-input wf-textarea"
              rows={4}
              value={cfg.message ?? ''}
              onChange={(e) => updateNodeConfig(activeNode.id, { message: e.target.value }, true)}
            />
          </Field>
        </>
      ) : null}

      {/* ------------- end ------------- */}
      {activeNode.type === 'end' ? (
        <Field label="Outcome">
          <select
            className="wf-input"
            value={cfg.outcome}
            onChange={(e) => updateNodeConfig(activeNode.id, { outcome: e.target.value })}
          >
            {['Completed', 'Completed with warnings', 'Failed'].map((o) => (
              <option key={o}>{o}</option>
            ))}
          </select>
        </Field>
      ) : null}

      <div className="wf-inspector-actions">
        <button
          type="button"
          className="wf-btn"
          onClick={() => duplicateNodes([activeNode.id])}
        >
          ⧉ Duplicate
        </button>
        <button
          type="button"
          className="wf-btn wf-btn--danger"
          onClick={() => deleteElements([activeNode.id], [])}
        >
          ✕ Delete
        </button>
      </div>
    </aside>
  );
}

/* ------------------------------------------------------------------ *
 * Shown when nothing is selected: workflow level settings
 * ------------------------------------------------------------------ */
function WorkflowSettings() {
  const name = useWorkflowStore((s) => s.name);
  const description = useWorkflowStore((s) => s.description);
  const setMeta = useWorkflowStore((s) => s.setMeta);
  const sampleData = useWorkflowStore((s) => s.sampleData);
  const setSampleData = useWorkflowStore((s) => s.setSampleData);
  const nodes = useWorkflowStore((s) => s.nodes);
  const edges = useWorkflowStore((s) => s.edges);
  const issues = useWorkflowStore((s) => s.issues);

  const [text, setText] = useState(() => JSON.stringify(sampleData, null, 2));
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    setText(JSON.stringify(sampleData, null, 2));
  }, [sampleData]);

  return (
    <aside className="wf-inspector">
      <div className="wf-panel-title">Workflow</div>
      <div className="wf-panel-sub">Nothing is selected — global settings</div>

      <Field label="Name">
        <input
          className="wf-input"
          value={name}
          onChange={(e) => setMeta(e.target.value, description, true)}
        />
      </Field>

      <Field label="Description">
        <textarea
          className="wf-input wf-textarea"
          rows={3}
          value={description}
          onChange={(e) => setMeta(name, e.target.value, true)}
        />
      </Field>

      <div className="wf-meta-grid">
        <span>Nodes</span>
        <b>{nodes.length}</b>
        <span>Connections</span>
        <b>{edges.length}</b>
        <span>Issues</span>
        <b className={issues.some((i) => i.level === 'error') ? 'wf-bad' : 'wf-good'}>
          {issues.length === 0 ? 'none' : issues.length}
        </b>
      </div>

      <div className="wf-subhead">
        <span>Test data (JSON)</span>
        <span className="wf-note-inline">used by conditions</span>
      </div>
      <textarea
        className="wf-input wf-textarea wf-mono"
        rows={12}
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <button
        type="button"
        className="wf-btn wf-btn--block"
        onClick={() => {
          const ok = setSampleData(text);
          setMsg(
            ok
              ? { ok: true, text: 'Test data saved ✓' }
              : { ok: false, text: 'Invalid JSON — not saved' },
          );
        }}
      >
        Apply test data
      </button>
      {msg ? <p className={`wf-note ${msg.ok ? 'wf-good' : 'wf-bad'}`}>{msg.text}</p> : null}

      <p className="wf-note">
        Select a node or a connection to configure it. Click empty canvas space to come back here.
      </p>
    </aside>
  );
}
