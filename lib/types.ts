import type { Edge, Node } from 'reactflow';

/* ------------------------------------------------------------------ *
 * Node kinds supported by the builder
 * ------------------------------------------------------------------ */
export type NodeKind =
  | 'trigger'
  | 'condition'
  | 'action'
  | 'delay'
  | 'transform'
  | 'notify'
  | 'end';

export type NodeStatus = 'idle' | 'pending' | 'running' | 'success' | 'error' | 'skipped';

/** One comparison inside a condition node (a node can hold several). */
export interface ConditionClause {
  id: string;
  field: string;
  operator: string;
  value: string;
}

/** A rule attached to a single branch (multi-way / switch routing). */
export interface BranchRule {
  combine: 'AND' | 'OR';
  clauses: ConditionClause[];
}

/** A single outgoing branch of a condition node (dynamic list). */
export interface Branch {
  id: string;
  label: string;
  color: string;
  /**
   * Multi-way rule: when ANY branch of the node carries a rule, the node works
   * like a switch — branches are checked top-to-bottom and the first rule that
   * passes wins. A branch WITHOUT a rule is the "else" fallback.
   * When NO branch has a rule the node falls back to the legacy behaviour
   * (node-level clauses → first branch = true, second = false).
   */
  rule?: BranchRule;
}

/** All per-node configuration knobs understood by the POC. */
export interface NodeConfig {
  // trigger
  eventType?: string;
  schedule?: string;
  // condition
  field?: string;
  operator?: string;
  value?: string;
  /** multi-clause conditions: every clause must pass (ALL) or any (ANY) */
  clauses?: ConditionClause[];
  combine?: 'AND' | 'OR';
  // action
  method?: string;
  url?: string;
  payload?: string;
  retries?: boolean;
  // delay
  duration?: number;
  unit?: 'seconds' | 'minutes' | 'hours';
  // transform
  expression?: string;
  // notify
  channel?: string;
  recipient?: string;
  message?: string;
  // end
  outcome?: string;
}

/**
 * Visual silhouette of a node (Miro-style flowchart shapes).
 * Assigned at creation time from the block kind (KIND_META.shape) and
 * changeable per node in the inspector's "Shape" picker.
 *
 *   rounded / rect / pill / tag / bubble / circle → border-radius only
 *   rhombus / triangle / hexagon / parallelogram / chevron → clip-path layer
 */
export type NodeShape =
  | 'rounded'
  | 'rect'
  | 'pill'
  | 'tag'
  | 'bubble'
  | 'circle'
  | 'rhombus'
  | 'triangle'
  | 'hexagon'
  | 'parallelogram'
  | 'chevron';

/** Legacy shape ids stored by older saves → current shape. */
export const SHAPE_ALIASES: Record<string, NodeShape> = {
  diamond: 'rhombus',
  square: 'rect',
  capsule: 'pill',
  wave: 'parallelogram',
  stop: 'circle',
};

export function normalizeShape(shape: string | undefined, fallback: NodeShape): NodeShape {
  if (!shape) return fallback;
  return (SHAPE_ALIASES[shape] ?? shape) as NodeShape;
}

export interface WorkflowNodeData {
  kind: NodeKind;
  label: string;
  description: string;
  color: string;
  /** visual shape, fixed when the node is created from its kind */
  shape?: NodeShape;
  /** optional catalog icon (emoji) shown instead of the kind icon */
  icon?: string;
  status: NodeStatus;
  config: NodeConfig;
  /** Only used by condition nodes. */
  branches?: Branch[];
}

export interface EdgeData {
  label?: string;
  color?: string;
  /** subtle pulse while the run is travelling through this edge */
  running?: boolean;
  /** user wants a permanently animated edge */
  animated?: boolean;
  note?: string;
}

export type WFNode = Node<WorkflowNodeData, NodeKind>;
export type WFEdge = Edge<EdgeData>;

export interface WorkflowFile {
  id: string;
  version: number;
  name: string;
  description: string;
  createdAt: string;
  updatedAt: string;
  nodes: WFNode[];
  edges: WFEdge[];
  /** JSON used to evaluate conditions during a simulated run. */
  sampleData: Record<string, unknown>;
}

export interface LogEntry {
  id: string;
  time: string;
  level: 'info' | 'success' | 'warn' | 'error' | 'branch';
  node?: string;
  message: string;
}

export interface ValidationIssue {
  level: 'error' | 'warning';
  message: string;
  nodeId?: string;
}
