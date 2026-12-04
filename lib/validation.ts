import type { ValidationIssue, WFEdge, WFNode } from './types';
import { getClauses, hasBranchRules } from './conditions';

/**
 * Static checks shown in the "Issues" panel of the builder.
 */
export function validateWorkflow(nodes: WFNode[], edges: WFEdge[]): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  if (nodes.length === 0) {
    issues.push({ level: 'error', message: 'The canvas is empty — add a Trigger node to begin.' });
    return issues;
  }

  const triggers = nodes.filter((n) => n.type === 'trigger');
  if (triggers.length === 0) {
    issues.push({ level: 'error', message: 'Workflow has no Trigger node.' });
  }
  if (triggers.length > 1) {
    issues.push({
      level: 'warning',
      message: `Workflow has ${triggers.length} triggers; only the first one will start a run.`,
      nodeId: triggers[1].id,
    });
  }

  const incoming = new Map<string, number>();
  edges.forEach((e) => incoming.set(e.target, (incoming.get(e.target) ?? 0) + 1));

  nodes.forEach((n) => {
    const ins = incoming.get(n.id) ?? 0;
    if (n.type !== 'trigger' && ins === 0) {
      issues.push({
        level: 'warning',
        message: `"${n.data.label}" has no incoming connection (orphan).`,
        nodeId: n.id,
      });
    }
  });

  nodes.forEach((n) => {
    if (n.type === 'condition') {
      const branches = n.data.branches ?? [];
      const clauses = getClauses(n.data.config);
      const switchMode = hasBranchRules(branches);
      const used = edges.filter((e) => e.source === n.id).map((e) => e.sourceHandle);
      if (branches.length < 2) {
        issues.push({
          level: 'error',
          message: `Condition "${n.data.label}" needs at least two branches.`,
          nodeId: n.id,
        });
      }
      branches.forEach((b) => {
        if (!used.includes(b.id)) {
          issues.push({
            level: 'warning',
            message: `Condition "${n.data.label}" branch "${b.label}" is not connected.`,
            nodeId: n.id,
          });
        }
      });
      if (clauses.length === 0 && !switchMode) {
        issues.push({
          level: 'error',
          message: `Condition "${n.data.label}" has no clause to evaluate.`,
          nodeId: n.id,
        });
      }
      clauses.forEach((c) => {
        if (!c.field && !switchMode) {
          issues.push({
            level: 'error',
            message: `Condition "${n.data.label}" has a clause without a field.`,
            nodeId: n.id,
          });
        }
      });

      /* ---- multi-way switch checks ---- */
      if (switchMode) {
        branches.forEach((b) => {
          (b.rule?.clauses ?? []).forEach((c) => {
            if (!c.field) {
              issues.push({
                level: 'error',
                message: `Condition "${n.data.label}" — branch "${b.label}" has a rule clause without a field.`,
                nodeId: n.id,
              });
            }
          });
        });
        if (!branches.some((b) => !b.rule || b.rule.clauses.length === 0)) {
          issues.push({
            level: 'warning',
            message: `Condition "${n.data.label}" is a switch but has no else branch — a run may stop here if no rule matches.`,
            nodeId: n.id,
          });
        }
      }
    }
    if (n.type === 'action' && !n.data.config.url) {
      issues.push({
        level: 'warning',
        message: `Action "${n.data.label}" has no URL configured.`,
        nodeId: n.id,
      });
    }
    if (n.type !== 'end' && !edges.some((e) => e.source === n.id)) {
      issues.push({
        level: 'warning',
        message: `"${n.data.label}" has no outgoing connection — the flow stops here.`,
        nodeId: n.id,
      });
    }
  });

  // Reachability from the first trigger
  const trigger = triggers[0];
  if (trigger) {
    const seen = new Set<string>([trigger.id]);
    const queue = [trigger.id];
    while (queue.length) {
      const cur = queue.shift() as string;
      edges.filter((e) => e.source === cur).forEach((e) => {
        if (!seen.has(e.target)) {
          seen.add(e.target);
          queue.push(e.target);
        }
      });
    }
    nodes.forEach((n) => {
      if (!seen.has(n.id)) {
        issues.push({
          level: 'warning',
          message: `"${n.data.label}" is unreachable from the trigger.`,
          nodeId: n.id,
        });
      }
    });
  }

  if (nodes.length > 0 && !nodes.some((n) => n.type === 'end')) {
    issues.push({ level: 'warning', message: 'No End node — the workflow never formally finishes.' });
  }

  return issues;
}
