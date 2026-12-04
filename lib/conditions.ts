import type { Branch, BranchRule, ConditionClause, NodeConfig } from './types';

/**
 * Condition helpers: a node can now hold **several clauses** that are combined
 * with ALL (AND) or ANY (OR). Older nodes that only store field/operator/value
 * are transparently treated as a single clause.
 */

export function getClauses(config: NodeConfig): ConditionClause[] {
  if (config.clauses && config.clauses.length > 0) return config.clauses;
  if (config.field) {
    return [
      {
        id: 'c_legacy',
        field: config.field,
        operator: config.operator ?? '==',
        value: config.value ?? '',
      },
    ];
  }
  return [];
}

export function clauseText(c: ConditionClause): string {
  return `${c.field || '?'} ${c.operator} ${c.value ?? ''}`.trim();
}

/** Flattens the trigger/test payload into dot-paths usable as field suggestions. */
export function collectPaths(
  obj: unknown,
  prefix = '',
  depth = 0,
  out: string[] = [],
): string[] {
  if (depth > 4 || obj === null || typeof obj !== 'object') return out;
  Object.entries(obj as Record<string, unknown>).forEach(([key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    out.push(path);
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      collectPaths(value, path, depth + 1, out);
    }
  });
  return out;
}

export interface ClauseResult {
  clause: ConditionClause;
  actual: unknown;
  ok: boolean;
}

export interface ConditionEvaluation {
  results: ClauseResult[];
  combine: 'AND' | 'OR';
  passed: boolean;
}

function getPath(obj: unknown, path: string): unknown {
  if (!path) return obj;
  return path.split('.').reduce<unknown>((acc, key) => {
    if (acc && typeof acc === 'object') return (acc as Record<string, unknown>)[key];
    return undefined;
  }, obj);
}

export function compare(operator: string, actual: unknown, expected: string): boolean {
  const numA = Number(actual);
  const numB = Number(expected);
  const numeric = !Number.isNaN(numA) && !Number.isNaN(numB) && expected !== '';
  const a = numeric ? numA : actual;
  const b = numeric ? numB : expected;
  switch (operator) {
    case '==':
      // eslint-disable-next-line eqeqeq
      return a == b;
    case '!=':
      // eslint-disable-next-line eqeqeq
      return a != b;
    case '>':
      return (a as number) > (b as number);
    case '<':
      return (a as number) < (b as number);
    case '>=':
      return (a as number) >= (b as number);
    case '<=':
      return (a as number) <= (b as number);
    case 'contains':
      return String(actual ?? '').toLowerCase().includes(String(expected).toLowerCase());
    case 'exists':
      return actual !== undefined && actual !== null && actual !== '';
    case 'isTrue':
      return actual === true || actual === 'true' || actual === 1;
    default:
      return false;
  }
}

export const OPERATORS = [
  '==',
  '!=',
  '>',
  '<',
  '>=',
  '<=',
  'contains',
  'exists',
  'isTrue',
] as const;

export const OPERATOR_LABELS: Record<string, string> = {
  '==': 'equals',
  '!=': 'not equals',
  '>': 'greater than',
  '<': 'less than',
  '>=': 'greater or equal',
  '<=': 'less or equal',
  contains: 'contains',
  exists: 'exists',
  isTrue: 'is true',
};

/** Evaluates every clause of a condition node against the test data. */
export function evaluateCondition(
  config: NodeConfig,
  sample: Record<string, unknown>,
): ConditionEvaluation {
  const clauses = getClauses(config);
  const combine = config.combine === 'OR' ? 'OR' : 'AND';
  const results = clauses.map((clause) => {
    const actual = getPath(sample, clause.field);
    return { clause, actual, ok: compare(clause.operator, actual, clause.value) };
  });
  const passed =
    results.length === 0
      ? false
      : combine === 'OR'
        ? results.some((r) => r.ok)
        : results.every((r) => r.ok);
  return { results, combine, passed };
}

/** One-line summary for the node card / logs: "a >= 100 AND b == x". */
export function conditionSummary(config: NodeConfig): string {
  const clauses = getClauses(config);
  if (clauses.length === 0) return 'no condition set';
  const glue = config.combine === 'OR' ? ' OR ' : ' AND ';
  return clauses.map(clauseText).join(glue);
}

/* ------------------------------------------------------------------ *
 *  Multi-way (switch) routing: each branch carries its own rule.
 *  e.g.  "< 20"  ·  ">= 20 AND <= 40"  ·  "> 40 AND <= 70"  ·  else
 * ------------------------------------------------------------------ */

export function ruleSummary(rule: BranchRule | undefined): string {
  if (!rule || rule.clauses.length === 0) return 'else';
  const glue = rule.combine === 'OR' ? ' OR ' : ' AND ';
  return rule.clauses.map(clauseText).join(glue);
}

export interface BranchRoute {
  branch: Branch;
  /** undefined for the rule-less "else" branch */
  evaluation?: ConditionEvaluation;
}

/**
 * Picks the branch to take when branches carry individual rules.
 * Rules are checked top-to-bottom; first pass wins; a branch without a
 * rule is the fallback ("else"). Returns the chosen route plus every
 * evaluated route so the caller can log them all.
 */
export function routeBranches(
  branches: Branch[],
  sample: Record<string, unknown>,
): { chosen: Branch | undefined; routes: BranchRoute[] } {
  const routes: BranchRoute[] = [];
  let chosen: Branch | undefined;
  let elseBranch: Branch | undefined;

  branches.forEach((b) => {
    if (!b.rule || b.rule.clauses.length === 0) {
      if (!elseBranch) elseBranch = b;
      routes.push({ branch: b });
      return;
    }
    const evaluation = evaluateCondition(
      { clauses: b.rule.clauses, combine: b.rule.combine },
      sample,
    );
    routes.push({ branch: b, evaluation });
    if (!chosen && evaluation.passed) chosen = b;
  });

  if (!chosen) chosen = elseBranch;
  return { chosen, routes };
}

/** True when the node uses per-branch rules (switch mode) instead of legacy true/false. */
export function hasBranchRules(branches: Branch[] | undefined): boolean {
  return !!branches?.some((b) => b.rule && b.rule.clauses.length > 0);
}
