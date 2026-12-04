import { nanoid } from './id';

export interface StoredWorkflowMeta {
  id: string;
  name: string;
  description: string;
  updatedAt: string;
  nodeCount: number;
}

type Index = Record<string, StoredWorkflowMeta>;

const INDEX_KEY = 'wfb:index:v1';
const BODY_PREFIX = 'wfb:flow:';

function safeParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function browser(): boolean {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
}

export function listWorkflows(): StoredWorkflowMeta[] {
  if (!browser()) return [];
  const index = safeParse<Index>(window.localStorage.getItem(INDEX_KEY), {});
  return Object.values(index).sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
}

import type { WorkflowFile } from './types';

export function saveWorkflow(flow: WorkflowFile): void {
  if (!browser()) return;
  const index = safeParse<Index>(window.localStorage.getItem(INDEX_KEY), {});
  index[flow.id] = {
    id: flow.id,
    name: flow.name,
    description: flow.description,
    updatedAt: flow.updatedAt,
    nodeCount: flow.nodes.length,
  };
  window.localStorage.setItem(INDEX_KEY, JSON.stringify(index));
  window.localStorage.setItem(BODY_PREFIX + flow.id, JSON.stringify(flow));
}

export function loadWorkflow<T>(id: string): T | null {
  if (!browser()) return null;
  return safeParse<T | null>(window.localStorage.getItem(BODY_PREFIX + id), null);
}

export function deleteWorkflow(id: string): void {
  if (!browser()) return;
  const index = safeParse<Index>(window.localStorage.getItem(INDEX_KEY), {});
  delete index[id];
  window.localStorage.setItem(INDEX_KEY, JSON.stringify(index));
  window.localStorage.removeItem(BODY_PREFIX + id);
}

export function newId(prefix = 'wf_'): string {
  return nanoid(prefix);
}
