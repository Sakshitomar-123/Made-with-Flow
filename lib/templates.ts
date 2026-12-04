import { nanoid } from './id';
import type { NodeKind, NodeShape, WFEdge, WFNode, WorkflowFile, WorkflowNodeData } from './types';
import { DEFAULT_COLOR, markerIdFor } from './colors';

/* ------------------------------------------------------------------ *
 *  Node kind metadata: icon, title, default config, palette label
 * ------------------------------------------------------------------ */
export const KIND_META: Record<
  NodeKind,
  { icon: string; title: string; hint: string; color: string; shape: NodeShape }
> = {
  trigger: { icon: '⚡', title: 'Trigger', hint: 'Starts the workflow', color: '#8b5cf6', shape: 'tag' },
  condition: { icon: '⑂', title: 'Condition', hint: 'Branch with logic', color: '#f59e0b', shape: 'rhombus' },
  action: { icon: '⚙', title: 'Action', hint: 'Call an API / service', color: '#3b82f6', shape: 'rect' },
  delay: { icon: '⏱', title: 'Delay', hint: 'Wait before continuing', color: '#06b6d4', shape: 'pill' },
  transform: { icon: '⇄', title: 'Transform', hint: 'Map / reshape data', color: '#f97316', shape: 'parallelogram' },
  notify: { icon: '✉', title: 'Notify', hint: 'Slack / Email / SMS', color: '#84cc16', shape: 'bubble' },
  end: { icon: '⏻', title: 'End', hint: 'Finish the workflow', color: '#64748b', shape: 'circle' },
};

/** Every shape offered in the inspector's shape picker. */
export const SHAPE_OPTIONS: { id: NodeShape; label: string }[] = [
  { id: 'rounded', label: 'Rounded' },
  { id: 'rect', label: 'Rectangle' },
  { id: 'rhombus', label: 'Rhombus' },
  { id: 'triangle', label: 'Triangle' },
  { id: 'hexagon', label: 'Hexagon' },
  { id: 'parallelogram', label: 'Parallelogram' },
  { id: 'chevron', label: 'Chevron' },
  { id: 'pill', label: 'Pill' },
  { id: 'tag', label: 'Tag' },
  { id: 'bubble', label: 'Speech bubble' },
  { id: 'circle', label: 'Circle' },
];

export const PALETTE_ORDER: NodeKind[] = [
  'trigger',
  'condition',
  'action',
  'delay',
  'transform',
  'notify',
  'end',
];

export function defaultConfig(kind: NodeKind): WorkflowNodeData['config'] {
  switch (kind) {
    case 'trigger':
      return { eventType: 'Webhook', schedule: 'Manual / event driven' };
    case 'condition':
      return {
        combine: 'AND',
        clauses: [{ id: nanoid('cl_'), field: 'data.value', operator: '==', value: '' }],
        field: 'data.value',
        operator: '==',
        value: '',
      };
    case 'action':
      return {
        method: 'POST',
        url: 'https://api.example.com/v1/resource',
        payload: '{\n  "id": "{{trigger.id}}"\n}',
        retries: true,
      };
    case 'delay':
      return { duration: 5, unit: 'minutes' };
    case 'transform':
      return { expression: '{ total: data.amount * 1.2 }' };
    case 'notify':
      return {
        channel: 'Slack',
        recipient: '#general',
        message: 'Workflow step completed for {{trigger.id}}',
      };
    case 'end':
      return { outcome: 'Completed' };
    default:
      return {};
  }
}

export function defaultBranches() {
  return [
    { id: 'b-yes', label: 'True', color: '#10b981' },
    { id: 'b-no', label: 'False', color: '#f43f5e' },
  ];
}

export function createNode(
  kind: NodeKind,
  position: { x: number; y: number },
  overrides: Partial<WorkflowNodeData> = {},
  id?: string,
): WFNode {
  const meta = KIND_META[kind];
  const data: WorkflowNodeData = {
    kind,
    label: overrides.label ?? `${meta.title} step`,
    description: overrides.description ?? '',
    color: overrides.color ?? meta.color,
    icon: overrides.icon,
    // the silhouette is decided the moment the block is created
    shape: overrides.shape ?? meta.shape,
    status: 'idle',
    config: { ...defaultConfig(kind), ...(overrides.config ?? {}) },
    branches: kind === 'condition' ? overrides.branches ?? defaultBranches() : undefined,
  };
  return {
    id: id ?? nanoid(),
    type: kind,
    position,
    data,
    selected: false,
  };
}

export function createEdge(
  source: string,
  target: string,
  sourceHandle: string | null | undefined,
  opts: { color: string; label?: string; condition?: boolean },
): WFEdge {
  return {
    id: nanoid('e_'),
    source,
    target,
    sourceHandle: sourceHandle ?? 'out',
    targetHandle: 'in',
    type: 'colored',
    data: { color: opts.color, label: opts.label ?? '', running: false },
    markerEnd: `url(#${markerIdFor(opts.color)})`,
  } as WFEdge;
}

/* ------------------------------------------------------------------ *
 *  Dummy workflow used as the default demo
 * ------------------------------------------------------------------ */
export function sampleWorkflow(id = nanoid('wf_')): WorkflowFile {
  const now = new Date().toISOString();

  const trigger = createNode(
    'trigger',
    { x: 40, y: 260 },
    {
      label: 'New Order Received',
      description: 'Fires when the storefront posts a new order',
      color: '#8b5cf6',
      config: {
        eventType: 'Webhook',
        schedule: 'POST /hooks/new-order',
        payload: '{\n  "order": { "total": 250 },\n  "customer": { "tier": "gold" }\n}',
      },
    },
    'n_trigger',
  );

  const enrich = createNode(
    'action',
    { x: 320, y: 260 },
    {
      label: 'Enrich Customer',
      description: 'Pull the CRM record for the buyer',
      color: '#06b6d4',
      config: {
        method: 'GET',
        url: 'https://api.crm.internal/customers/{{customer.id}}',
        retries: true,
      },
    },
    'n_enrich',
  );

  const condition = createNode(
    'condition',
    { x: 620, y: 250 },
    {
      label: 'High-value order?',
      description: 'Route big orders to the sales flow',
      color: '#f59e0b',
      config: {
        combine: 'AND',
        clauses: [
          { id: 'cl_1', field: 'order.total', operator: '>=', value: '100' },
          { id: 'cl_2', field: 'order.total', operator: '<=', value: '1000' },
          { id: 'cl_3', field: 'customer.tier', operator: '==', value: 'gold' },
        ],
        field: 'order.total',
        operator: '>=',
        value: '100',
      },
    },
    'n_condition',
  );

  const deal = createNode(
    'action',
    { x: 930, y: 90 },
    {
      label: 'Create CRM Deal',
      description: 'Open a deal for the sales team',
      color: '#3b82f6',
      config: {
        method: 'POST',
        url: 'https://api.crm.internal/deals',
        payload: '{\n  "amount": {{order.total}},\n  "stage": "qualified"\n}',
        retries: true,
      },
    },
    'n_deal',
  );

  const pricing = createNode(
    'transform',
    { x: 930, y: 430 },
    {
      label: 'Apply Standard Pricing',
      description: 'Fallback price book for smaller orders',
      color: '#f97316',
      config: { expression: '{ priceBook: "standard", discount: 0 }' },
    },
    'n_pricing',
  );

  const wait = createNode(
    'delay',
    { x: 1230, y: 90 },
    {
      label: 'Wait for Review',
      description: 'Give sales a short window to react',
      color: '#06b6d4',
      config: { duration: 5, unit: 'minutes' },
    },
    'n_wait',
  );

  const receipt = createNode(
    'notify',
    { x: 1230, y: 430 },
    {
      label: 'Send Receipt Email',
      description: 'Receipt to the customer + channel update',
      color: '#84cc16',
      config: {
        channel: 'Email',
        recipient: '{{customer.email}}',
        message: 'Thanks for your order {{order.id}}!',
      },
    },
    'n_receipt',
  );

  const end = createNode(
    'end',
    { x: 1530, y: 260 },
    { label: 'Order Processed', color: '#64748b', config: { outcome: 'Completed' } },
    'n_end',
  );

  const nodes: WFNode[] = [trigger, enrich, condition, deal, pricing, wait, receipt, end];

  const edges: WFEdge[] = [
    createEdge('n_trigger', 'n_enrich', 'out', { color: '#8b5cf6' }),
    createEdge('n_enrich', 'n_condition', 'out', { color: '#06b6d4' }),
    createEdge('n_condition', 'n_deal', 'b-yes', {
      color: '#10b981',
      label: 'True',
      condition: true,
    }),
    createEdge('n_condition', 'n_pricing', 'b-no', {
      color: '#f43f5e',
      label: 'False',
      condition: true,
    }),
    createEdge('n_deal', 'n_wait', 'out', { color: '#3b82f6' }),
    createEdge('n_wait', 'n_receipt', 'out', { color: '#06b6d4' }),
    createEdge('n_pricing', 'n_receipt', 'out', { color: '#f97316' }),
    createEdge('n_receipt', 'n_end', 'out', { color: '#84cc16' }),
  ];

  return {
    id,
    version: 1,
    name: 'Order Processing (demo)',
    description:
      'Sample workflow: webhook trigger → CRM enrichment → high-value condition → two branches that re-join before the receipt notification.',
    createdAt: now,
    updatedAt: now,
    nodes,
    edges,
    sampleData: {
      order: { id: 'ORD-1042', total: 250, currency: 'USD' },
      customer: { id: 'cus_88', tier: 'gold', email: 'ada@example.com' },
      employee: { id: 'emp_1024', name: 'Ada Lovelace', department: 'Engineering', designation: 'Senior Engineer' },
      inventory: { inStock: true },
    },
  };
}

/** Empty starter with a single trigger node. */
export function blankWorkflow(id = nanoid('wf_')): WorkflowFile {
  const now = new Date().toISOString();
  const trigger = createNode('trigger', { x: 120, y: 260 }, { label: 'Start' }, 'n_start');
  return {
    id,
    version: 1,
    name: 'Untitled workflow',
    description: '',
    createdAt: now,
    updatedAt: now,
    nodes: [trigger],
    edges: [],
    sampleData: { data: { value: 1 } },
  };
}
