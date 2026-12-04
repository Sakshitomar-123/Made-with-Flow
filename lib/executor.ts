import { evaluateCondition, hasBranchRules, OPERATOR_LABELS, routeBranches } from './conditions';
import type { LogEntry, NodeStatus, WFEdge, WFNode } from './types';

/**
 * The execution engine runs outside React: the store hands it a small API
 * object and it walks the graph, updating statuses / logs as it goes.
 */
export interface RunApi {
  getNodes(): WFNode[];
  getEdges(): WFEdge[];
  getSampleData(): Record<string, unknown>;
  setStatus(nodeId: string, status: NodeStatus): void;
  setEdgeRunning(edgeId: string, on: boolean): void;
  log(entry: Omit<LogEntry, 'id' | 'time'>): void;
  shouldStop(): boolean;
}

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

const TRUE_LABEL = /^(true|yes|t|y|1)$/i;
const FALSE_LABEL = /^(false|no|f|n|0)$/i;

function pickBranch(
  branches: { id: string; label: string }[],
  result: boolean,
): { id: string; label: string } | undefined {
  if (result) {
    return branches.find((b) => TRUE_LABEL.test(b.label.trim())) ?? branches[0];
  }
  return branches.find((b) => FALSE_LABEL.test(b.label.trim())) ?? branches[1] ?? branches[0];
}

/** Walks the graph from the trigger, simulating every step. */
export async function executeWorkflow(api: RunApi): Promise<void> {
  const nodes = api.getNodes();
  const edges = api.getEdges();
  const sample = api.getSampleData();
  const byId = new Map(nodes.map((n) => [n.id, n]));

  const trigger = nodes.find((n) => n.type === 'trigger');
  if (!trigger) {
    api.log({ level: 'error', message: 'No trigger node found — nothing to run.' });
    return;
  }

  api.log({
    level: 'info',
    node: trigger.id,
    message: `Workflow started by trigger "${trigger.data.label}"`,
  });

  const visited = new Set<string>();
  const queue: string[] = [trigger.id];
  let executed = 0;

  while (queue.length && !api.shouldStop()) {
    const id = queue.shift() as string;
    if (visited.has(id)) continue;
    visited.add(id);
    const node = byId.get(id);
    if (!node) continue;

    api.setStatus(id, 'running');
    api.log({ level: 'info', node: id, message: `▶ ${node.data.label}` });
    await sleep(node.type === 'delay' ? 1200 : 420);

    if (api.shouldStop()) {
      api.setStatus(id, 'idle');
      break;
    }

    api.setStatus(id, 'success');
    executed += 1;
    if (node.type === 'delay') {
      api.log({
        level: 'success',
        node: id,
        message: `⏳ waited ${node.data.config.duration ?? 0} ${node.data.config.unit ?? 'minutes'} (simulated)`,
      });
    } else if (node.type === 'action') {
      api.log({
        level: 'success',
        node: id,
        message: `✓ ${node.data.config.method ?? 'POST'} ${node.data.config.url ?? ''} → 200 OK`,
      });
    } else if (node.type === 'notify') {
      api.log({
        level: 'success',
        node: id,
        message: `✓ ${node.data.config.channel ?? 'Slack'} message delivered to ${
          node.data.config.recipient ?? '#general'
        }`,
      });
    } else {
      api.log({ level: 'success', node: id, message: `✓ ${node.data.label} completed` });
    }

    const outgoing = edges.filter((e) => e.source === id);

    if (node.type === 'condition') {
      const cfg = node.data.config;
      const branches = node.data.branches ?? [];
      let chosen: { id: string; label: string } | undefined;

      if (hasBranchRules(branches)) {
        /* -------- multi-way / switch: every branch has its own rule -------- */
        const { chosen: picked, routes } = routeBranches(branches, sample);
        chosen = picked;
        const lines = routes.map((r, i) => {
          if (!r.evaluation) return `${i + 1}) else "${r.branch.label}" (fallback)`;
          const detail = r.evaluation.results
            .map(
              (c) =>
                `${c.clause.field} ${OPERATOR_LABELS[c.clause.operator] ?? c.clause.operator} ${
                  c.clause.value !== '' ? c.clause.value : ''
                } → ${JSON.stringify(c.actual)} = ${c.ok ? 'TRUE' : 'FALSE'}`,
            )
            .join(r.evaluation.combine === 'OR' ? ' OR ' : ' AND ');
          return `${i + 1}) "${r.branch.label}": ${detail}`;
        });
        api.log({
          level: 'branch',
          node: id,
          message: `⑂ [switch · ${routes.length} routes] ${lines.join('  ·  ')}  ⇒  took "${
            chosen?.label ?? 'none'
          }"`,
        });
        if (!chosen) {
          api.log({
            level: 'warn',
            node: id,
            message: 'No branch rule matched and there is no else branch — flow stops here.',
          });
        }
      } else {
        /* -------- legacy: node-level clauses → first branch = true -------- */
        const evaluation = evaluateCondition(cfg, sample);
        chosen = pickBranch(branches, evaluation.passed);

        const detail =
          evaluation.results
            .map(
              (r, i) =>
                `${i + 1}) ${r.clause.field} ${OPERATOR_LABELS[r.clause.operator] ?? r.clause.operator} ${
                  r.clause.value !== '' ? r.clause.value : ''
                } → ${JSON.stringify(r.actual)} = ${r.ok ? 'TRUE' : 'FALSE'}`,
            )
            .join('  ·  ') || 'no clause configured';

        api.log({
          level: 'branch',
          node: id,
          message: `⑂ [${evaluation.combine === 'OR' ? 'ANY' : 'ALL'} of ${
            evaluation.results.length
          }] ${detail}  ⇒  ${evaluation.passed ? 'TRUE' : 'FALSE'} → took branch "${
            chosen?.label ?? '?'
          }"`,
        });
      }

      outgoing.forEach((e) => {
        if (chosen && e.sourceHandle === chosen.id) {
          api.setEdgeRunning(e.id, true);
          if (!visited.has(e.target)) queue.push(e.target);
        } else {
          const target = byId.get(e.target);
          if (target && !visited.has(e.target) && target.type !== 'end') {
            api.setStatus(e.target, 'skipped');
            api.log({
              level: 'warn',
              node: e.target,
              message: `↷ branch "${
                e.data?.label || e.label || e.sourceHandle || 'out'
              }" skipped "${target.data.label}"`,
            });
          } else if (target) {
            api.setStatus(e.target, 'skipped');
          }
        }
      });

      if (outgoing.length === 0) {
        api.log({ level: 'error', node: id, message: 'Condition has no outgoing branches.' });
      }
    } else {
      outgoing.forEach((e) => {
        api.setEdgeRunning(e.id, true);
        if (!visited.has(e.target)) queue.push(e.target);
      });
      if (outgoing.length === 0) {
        api.log({
          level: node.type === 'end' ? 'success' : 'warn',
          node: id,
          message:
            node.type === 'end'
              ? `⏻ "${node.data.label}" — flow finished (${node.data.config.outcome ?? 'Completed'})`
              : 'No outgoing connection — flow ends here.',
        });
      }
    }
  }

  if (api.shouldStop()) {
    api.log({ level: 'warn', message: '⛔ Run stopped by user.' });
  } else {
    api.log({ level: 'success', message: `✅ Run finished — ${executed} step(s) executed.` });
  }
}
