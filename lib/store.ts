import { create } from 'zustand';
import type { Connection, EdgeChange, NodeChange } from 'reactflow';
import { applyEdgeChanges, applyNodeChanges } from 'reactflow';

import { colorHex, markerIdFor } from './colors';
import type { CatalogItem } from './catalog';
import { executeWorkflow, RunApi } from './executor';
import { nanoid } from './id';
import { autoLayout } from './layout';
import { getRfInstance } from './rf';
import { blankWorkflow, createEdge, createNode } from './templates';
import type {
  BranchRule,
  EdgeData,
  LogEntry,
  NodeKind,
  NodeStatus,
  ValidationIssue,
  WFEdge,
  WFNode,
  WorkflowFile,
  WorkflowNodeData,
} from './types';

interface Snapshot {
  nodes: WFNode[];
  edges: WFEdge[];
  name: string;
  description: string;
}

interface Clipboard {
  nodes: WFNode[];
  edges: WFEdge[];
}

const MAX_HISTORY = 60;
let lastPushAt = 0;
let stopRequested = false;

function clone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T;
}

export interface WorkflowState {
  id: string;
  name: string;
  description: string;
  createdAt: string;
  sampleData: Record<string, unknown>;

  nodes: WFNode[];
  edges: WFEdge[];

  past: Snapshot[];
  future: Snapshot[];
  clipboard: Clipboard | null;
  dirty: boolean;
  issues: ValidationIssue[];

  activeNodeId: string | null;
  activeEdgeId: string | null;
  focus: { nodeId: string; nonce: number } | null;

  runtime: { running: boolean; logs: LogEntry[] };
  panel: { logs: boolean; issues: boolean };

  // --- history ---
  pushHistory: (coalesce?: boolean) => void;
  undo: () => void;
  redo: () => void;

  // --- meta ---
  initFromWorkflow: (flow: WorkflowFile) => void;
  setMeta: (name: string, description: string, coalesce?: boolean) => void;
  setSampleData: (json: string) => boolean;

  // --- graph mutations ---
  applyNodeChanges: (changes: NodeChange[]) => void;
  applyEdgeChanges: (changes: EdgeChange[]) => void;
  addNode: (kind: NodeKind, position?: { x: number; y: number }) => string;
  /** Create a node from a catalog template, or re-configure the selected node. */
  applyCatalogItem: (item: CatalogItem) => string;
  updateNode: (id: string, patch: Partial<WorkflowNodeData>, coalesce?: boolean) => void;
  updateNodeConfig: (id: string, patch: Partial<WorkflowNodeData['config']>, coalesce?: boolean) => void;
  setNodeColor: (id: string, hex: string) => void;
  addBranch: (id: string) => void;
  updateBranch: (
    id: string,
    branchId: string,
    patch: { label?: string; color?: string; rule?: BranchRule | null },
  ) => void;
  removeBranch: (id: string, branchId: string) => void;
  duplicateNodes: (ids: string[]) => string[];
  deleteElements: (nodeIds: string[], edgeIds: string[]) => void;
  connect: (connection: Connection) => void;
  updateEdgeData: (id: string, patch: Partial<EdgeData>, coalesce?: boolean) => void;

  // --- clipboard ---
  copySelection: () => void;
  pasteClipboard: () => void;
  deleteSelection: () => void;
  selectedNodeIds: () => string[];
  selectedEdgeIds: () => string[];

  // --- ui ---
  setActive: (nodeId?: string | null, edgeId?: string | null) => void;
  focusNode: (nodeId: string) => void;
  togglePanel: (panel: 'logs' | 'issues') => void;
  setIssues: (issues: ValidationIssue[]) => void;
  autoLayout: () => void;
  fitView: (duration?: number) => void;

  // --- persistence ---
  save: () => WorkflowFile;
  load: (flow: WorkflowFile) => void;
  resetNew: () => void;
  exportJson: () => string;

  // --- run ---
  run: () => Promise<void>;
  stop: () => void;
  resetRun: () => void;
  clearLogs: () => void;
}

function snapshot(state: WorkflowState): Snapshot {
  return {
    nodes: clone(state.nodes),
    edges: clone(state.edges),
    name: state.name,
    description: state.description,
  };
}

export const useWorkflowStore = create<WorkflowState>((set, get) => {
  const pushSnapshot = (snap: Snapshot) => {
    set((s) => ({
      past: [...s.past, snap].slice(-MAX_HISTORY),
      future: [],
      dirty: true,
    }));
  };

  const mutate = (fn: (state: WorkflowState) => Partial<WorkflowState>, coalesce = false) => {
    const s = get();
    if (!coalesce) pushSnapshot(snapshot(s));
    else {
      const now = Date.now();
      if (now - lastPushAt > 700) pushSnapshot(snapshot(s));
      lastPushAt = Date.now();
    }
    set((state) => ({ ...fn(state), dirty: true }));
  };

  const writeStatus = (id: string, status: NodeStatus) =>
    set((s) => ({
      nodes: s.nodes.map((n) => (n.id === id ? { ...n, data: { ...n.data, status } } : n)),
    }));

  const runApi: RunApi = {
    getNodes: () => get().nodes,
    getEdges: () => get().edges,
    getSampleData: () => get().sampleData,
    setStatus: writeStatus,
    setEdgeRunning: (edgeId, on) =>
      set((s) => ({
        edges: s.edges.map((e) =>
          e.id === edgeId ? { ...e, data: { ...(e.data ?? {}), running: on } } : e,
        ),
      })),
    log: (entry) =>
      set((s) => ({
        runtime: {
          ...s.runtime,
          logs: [
            ...s.runtime.logs,
            {
              ...entry,
              id: nanoid('log_'),
              time: new Date().toLocaleTimeString([], { hour12: false }),
            },
          ].slice(-300),
        },
      })),
    shouldStop: () => stopRequested,
  };

  return {
    id: 'draft',
    name: 'Untitled workflow',
    description: '',
    createdAt: new Date().toISOString(),
    sampleData: { data: { value: 1 } },

    nodes: [],
    edges: [],
    past: [],
    future: [],
    clipboard: null,
    dirty: false,
    issues: [],
    activeNodeId: null,
    activeEdgeId: null,
    focus: null,
    runtime: { running: false, logs: [] },
    panel: { logs: true, issues: false },

    /* ---------------- history ---------------- */
    pushHistory: (coalesce = false) => {
      const s = get();
      if (coalesce) {
        const now = Date.now();
        if (now - lastPushAt <= 700) return;
        lastPushAt = now;
      }
      pushSnapshot(snapshot(s));
    },

    undo: () => {
      const s = get();
      const prev = s.past[s.past.length - 1];
      if (!prev) return;
      set({
        past: s.past.slice(0, -1),
        future: [snapshot(s), ...s.future].slice(0, MAX_HISTORY),
        nodes: prev.nodes,
        edges: prev.edges,
        name: prev.name,
        description: prev.description,
        dirty: true,
      });
    },

    redo: () => {
      const s = get();
      const next = s.future[0];
      if (!next) return;
      set({
        future: s.future.slice(1),
        past: [...s.past, snapshot(s)].slice(-MAX_HISTORY),
        nodes: next.nodes,
        edges: next.edges,
        name: next.name,
        description: next.description,
        dirty: true,
      });
    },

    /* ---------------- meta ---------------- */
    initFromWorkflow: (flow) =>
      set({
        id: flow.id,
        name: flow.name,
        description: flow.description,
        createdAt: flow.createdAt,
        sampleData: flow.sampleData ?? {},
        nodes: clone(flow.nodes),
        edges: clone(flow.edges),
        past: [],
        future: [],
        dirty: false,
        activeNodeId: null,
        activeEdgeId: null,
        runtime: { running: false, logs: [] },
      }),

    setMeta: (name, description, coalesce = false) =>
      mutate(() => ({ name, description }), coalesce),

    setSampleData: (json) => {
      try {
        const parsed = JSON.parse(json) as Record<string, unknown>;
        mutate(() => ({ sampleData: parsed }));
        return true;
      } catch {
        return false;
      }
    },

    /* ---------------- graph ---------------- */
    applyNodeChanges: (changes) =>
      set((s) => ({ nodes: applyNodeChanges(changes, s.nodes) as WFNode[] })),

    applyEdgeChanges: (changes) =>
      set((s) => ({ edges: applyEdgeChanges(changes, s.edges) as WFEdge[] })),

    addNode: (kind, position) => {
      const rf = getRfInstance();
      const pos =
        position ??
        (rf
          ? rf.screenToFlowPosition({ x: window.innerWidth / 2 - 130, y: 220 })
          : { x: 200, y: 200 });
      const node = createNode(kind, pos);
      mutate((s) => ({ nodes: [...s.nodes, node] }));
      set({ activeNodeId: node.id, activeEdgeId: null });
      return node.id;
    },

    applyCatalogItem: (item) => {
      const s = get();
      const active = s.activeNodeId
        ? s.nodes.find((n) => n.id === s.activeNodeId)
        : undefined;
      const target = active && active.type === item.kind ? active : undefined;

      /* ---- re-configure the currently selected node ---- */
      if (target) {
        const oldBranches = target.data.branches ?? [];
        const newBranches = item.branches;
        // condition templates replace the branch list: remap existing edges by index
        const remap = new Map<string, string>();
        if (item.kind === 'condition' && newBranches) {
          oldBranches.forEach((b, i) => {
            if (newBranches[i]) remap.set(b.id, newBranches[i].id);
          });
        }

        mutate((state) => {
          const nodes = state.nodes.map((n) => {
            if (n.id !== target.id) return n;
            return {
              ...n,
              data: {
                ...n.data,
                label: item.name,
                description: item.description,
                color: item.color,
                icon: item.icon,
                config: { ...n.data.config, ...item.config },
                branches: newBranches ?? n.data.branches,
              },
            } as WFNode;
          });

          const edges = state.edges.map((e) => {
            if (e.source !== target.id) return e;
            const handle =
              remap.get(e.sourceHandle ?? 'out') ?? e.sourceHandle ?? 'out';
            const branch = newBranches?.find((b) => b.id === handle);
            const color = branch?.color ?? item.color;
            return {
              ...e,
              sourceHandle: handle,
              data: {
                ...(e.data ?? {}),
                color,
                ...(branch ? { label: branch.label } : {}),
              },
              markerEnd: `url(#${markerIdFor(color)})`,
            } as WFEdge;
          });

          return { nodes, edges };
        });

        return target.id;
      }

      /* ---- otherwise drop a brand new node on the canvas ---- */
      const rf = getRfInstance();
      const pos =
        typeof window !== 'undefined' && rf
          ? rf.screenToFlowPosition({ x: window.innerWidth / 2 - 130, y: 240 })
          : { x: 240, y: 240 };
      const node = createNode(item.kind, pos, {
        label: item.name,
        description: item.description,
        color: item.color,
        icon: item.icon,
        config: item.config,
        branches: item.branches,
      });
      mutate((state) => ({ nodes: [...state.nodes, node] }));
      set({ activeNodeId: node.id, activeEdgeId: null });
      return node.id;
    },

    updateNode: (id, patch, coalesce = false) =>
      mutate(
        (s) => ({
          nodes: s.nodes.map((n) => (n.id === id ? { ...n, data: { ...n.data, ...patch } } : n)),
        }),
        coalesce,
      ),

    updateNodeConfig: (id, patch, coalesce = false) =>
      mutate(
        (s) => ({
          nodes: s.nodes.map((n) =>
            n.id === id ? { ...n, data: { ...n.data, config: { ...n.data.config, ...patch } } } : n,
          ),
        }),
        coalesce,
      ),

    setNodeColor: (id, hex) => {
      const color = colorHex(hex);
      mutate((s) => {
        const nodes = s.nodes.map((n) => (n.id === id ? { ...n, data: { ...n.data, color } } : n));
        // recolour every outgoing edge so the flow keeps matching its source
        const edges = s.edges.map((e) =>
          e.source === id ? { ...e, data: { ...(e.data ?? {}), color }, markerEnd: `url(#${markerIdFor(color)})` } : e,
        );
        return { nodes, edges };
      });
    },

    addBranch: (id) =>
      mutate((s) => ({
        nodes: s.nodes.map((n) => {
          if (n.id !== id) return n;
          const branches = [...(n.data.branches ?? [])];
          branches.push({
            id: nanoid('b_'),
            label: `Branch ${branches.length + 1}`,
            color: '#64748b',
          });
          return { ...n, data: { ...n.data, branches } };
        }),
      })),

    updateBranch: (id, branchId, patch) =>
      mutate(
        (s) => ({
          nodes: s.nodes.map((n) => {
            if (n.id !== id) return n;
            const branches = (n.data.branches ?? []).map((b) => {
              if (b.id !== branchId) return b;
              const { rule, ...rest } = patch;
              const next: typeof b = { ...b, ...rest };
              if (rule !== undefined) {
                if (rule === null) delete next.rule;
                else next.rule = rule;
              }
              return next;
            });
            return { ...n, data: { ...n.data, branches } };
          }),
          // keep connected edges in sync with the branch label / colour
          edges: s.edges.map((e) => {
            if (e.source !== id || e.sourceHandle !== branchId) return e;
            return {
              ...e,
              data: {
                ...(e.data ?? {}),
                ...(patch.label !== undefined ? { label: patch.label } : {}),
                ...(patch.color !== undefined ? { color: patch.color } : {}),
              },
              ...(patch.color
                ? { markerEnd: `url(#${markerIdFor(colorHex(patch.color))})` }
                : {}),
            } as WFEdge;
          }),
        }),
        true,
      ),

    removeBranch: (id, branchId) =>
      mutate((s) => ({
        nodes: s.nodes.map((n) => {
          if (n.id !== id) return n;
          const branches = (n.data.branches ?? []).filter((b) => b.id !== branchId);
          return { ...n, data: { ...n.data, branches } };
        }),
        // drop edges that were attached to the removed branch
        edges: s.edges.filter((e) => !(e.source === id && e.sourceHandle === branchId)),
      })),

    updateEdgeData: (id, patch, coalesce = false) =>
      mutate(
        (s) => ({
          edges: s.edges.map((e) =>
            e.id === id
              ? {
                  ...e,
                  data: { ...(e.data ?? {}), ...patch },
                  ...(patch.color
                    ? { markerEnd: `url(#${markerIdFor(colorHex(patch.color))})` }
                    : {}),
                }
              : e,
          ),
        }),
        coalesce,
      ),

    /* ---------------- duplication & deletion ---------------- */
    duplicateNodes: (ids) => {
      const s = get();
      const idSet = new Set(ids);
      const offset = { x: 48, y: 64 };
      const map = new Map<string, string>();
      const copies: WFNode[] = s.nodes
        .filter((n) => idSet.has(n.id))
        .map((n) => {
          const newId = nanoid();
          map.set(n.id, newId);
          return {
            ...clone(n),
            id: newId,
            position: { x: n.position.x + offset.x, y: n.position.y + offset.y },
            selected: true,
            data: { ...clone(n).data, status: 'idle' as NodeStatus },
          };
        });

      const internalEdges: WFEdge[] = s.edges
        .filter((e) => idSet.has(e.source) && idSet.has(e.target))
        .map((e) => ({
          ...clone(e),
          id: nanoid('e_'),
          source: map.get(e.source) as string,
          target: map.get(e.target) as string,
          selected: false,
          data: { ...(e.data ?? {}), running: false },
        }));

      mutate((state) => ({
        nodes: [
          ...state.nodes.map((n) => (idSet.has(n.id) ? { ...n, selected: false } : n)),
          ...copies,
        ],
        edges: [...state.edges, ...internalEdges],
        activeNodeId: copies[0]?.id ?? state.activeNodeId,
      }));

      return copies.map((c) => c.id);
    },

    deleteElements: (nodeIds, edgeIds) => {
      const nSet = new Set(nodeIds);
      const eSet = new Set(edgeIds);
      if (!nSet.size && !eSet.size) return;
      mutate((s) => ({
        nodes: s.nodes.filter((n) => !nSet.has(n.id)),
        edges: s.edges.filter(
          (e) => !eSet.has(e.id) && !nSet.has(e.source) && !nSet.has(e.target),
        ),
        activeNodeId: nSet.has(s.activeNodeId ?? '') ? null : s.activeNodeId,
        activeEdgeId: eSet.has(s.activeEdgeId ?? '') ? null : s.activeEdgeId,
      }));
    },

    connect: (connection) => {
      const s = get();
      const source = s.nodes.find((n) => n.id === connection.source);
      if (!source) return;
      const duplicate = s.edges.some(
        (e) =>
          e.source === connection.source &&
          e.target === connection.target &&
          (e.sourceHandle ?? 'out') === (connection.sourceHandle ?? 'out'),
      );
      if (duplicate || connection.source === connection.target) return;

      const branch =
        source.type === 'condition'
          ? (source.data.branches ?? []).find((b) => b.id === connection.sourceHandle)
          : undefined;

      const edge = createEdge(
        connection.source as string,
        connection.target as string,
        connection.sourceHandle,
        {
          color: branch?.color ?? source.data.color,
          label: branch?.label ?? '',
          condition: !!branch,
        },
      );
      mutate(() => ({ edges: [...s.edges, edge] }));
    },

    /* ---------------- clipboard ---------------- */
    copySelection: () => {
      const s = get();
      const ids = new Set(s.nodes.filter((n) => n.selected).map((n) => n.id));
      if (!ids.size) return;
      const nodes = clone(s.nodes.filter((n) => ids.has(n.id)));
      const edges = clone(
        s.edges.filter((e) => ids.has(e.source) && ids.has(e.target)),
      );
      set({ clipboard: { nodes, edges } });
    },

    pasteClipboard: () => {
      const s = get();
      if (!s.clipboard?.nodes.length) return;
      const map = new Map<string, string>();
      const nodes = s.clipboard.nodes.map((n) => {
        const id = nanoid();
        map.set(n.id, id);
        return {
          ...n,
          id,
          position: { x: n.position.x + 40, y: n.position.y + 40 },
          selected: true,
          data: { ...n.data, status: 'idle' as NodeStatus },
        };
      });
      const edges = s.clipboard.edges.map((e) => ({
        ...e,
        id: nanoid('e_'),
        source: map.get(e.source) as string,
        target: map.get(e.target) as string,
        data: { ...(e.data ?? {}), running: false },
      }));
      mutate((state) => ({
        nodes: [
          ...state.nodes.map((n) => ({ ...n, selected: false })),
          ...nodes,
        ],
        edges: [...state.edges, ...edges],
        activeNodeId: nodes[0]?.id ?? state.activeNodeId,
      }));
    },

    selectedNodeIds: () => get().nodes.filter((n) => n.selected).map((n) => n.id),
    selectedEdgeIds: () => get().edges.filter((e) => e.selected).map((e) => e.id),

    deleteSelection: () => {
      const s = get();
      const nodeIds = s.nodes.filter((n) => n.selected).map((n) => n.id);
      const edgeIds = s.edges.filter((e) => e.selected).map((e) => e.id);
      if (!nodeIds.length && !edgeIds.length && s.activeNodeId) {
        s.deleteElements([s.activeNodeId], []);
        return;
      }
      s.deleteElements(nodeIds, edgeIds);
    },

    /* ---------------- ui ---------------- */
    setActive: (nodeId, edgeId) =>
      set({ activeNodeId: nodeId ?? null, activeEdgeId: edgeId ?? null }),

    focusNode: (nodeId) => {
      const node = get().nodes.find((n) => n.id === nodeId);
      const rf = getRfInstance();
      if (node && rf) {
        rf.setCenter(node.position.x + 130, node.position.y + 65, {
          zoom: 1.15,
          duration: 450,
        });
      }
      set({ activeNodeId: nodeId, activeEdgeId: null, focus: { nodeId, nonce: Date.now() } });
    },

    togglePanel: (panel) =>
      set((s) => ({ panel: { ...s.panel, [panel]: !s.panel[panel] } })),

    setIssues: (issues) => set({ issues }),

    autoLayout: () => {
      const s = get();
      pushSnapshot(snapshot(s));
      const positions = autoLayout(s.nodes, s.edges);
      set({
        nodes: s.nodes.map((n) => (positions.has(n.id) ? { ...n, position: positions.get(n.id)! } : n)),
        dirty: true,
      });
      setTimeout(() => getRfInstance()?.fitView({ padding: 0.2, duration: 400 }), 30);
    },

    fitView: (duration = 400) =>
      getRfInstance()?.fitView({ padding: 0.2, duration }),

    /* ---------------- persistence ---------------- */
    save: () => {
      const s = get();
      const flow: WorkflowFile = {
        id: s.id,
        version: 1,
        name: s.name,
        description: s.description,
        createdAt: s.createdAt,
        updatedAt: new Date().toISOString(),
        nodes: clone(s.nodes),
        edges: clone(s.edges),
        sampleData: s.sampleData,
      };
      set({ dirty: false });
      return flow;
    },

    load: (flow) => get().initFromWorkflow(flow),

    resetNew: () => get().initFromWorkflow(blankWorkflow()),

    exportJson: () => {
      const s = get();
      return JSON.stringify(
        {
          version: 1,
          name: s.name,
          description: s.description,
          nodes: s.nodes,
          edges: s.edges,
          sampleData: s.sampleData,
        },
        null,
        2,
      );
    },

    /* ---------------- run ---------------- */
    run: async () => {
      const s = get();
      if (s.runtime.running) return;
      stopRequested = false;
      set((state) => ({
        runtime: { running: true, logs: [] },
        panel: { ...state.panel, logs: true },
        nodes: state.nodes.map((n) => ({ ...n, data: { ...n.data, status: 'pending' as NodeStatus } })),
        edges: state.edges.map((e) => ({ ...e, data: { ...(e.data ?? {}), running: false } })),
      }));
      try {
        await executeWorkflow(runApi);
      } finally {
        set((state) => ({ runtime: { ...state.runtime, running: false } }));
      }
    },

    stop: () => {
      stopRequested = true;
    },

    resetRun: () =>
      set((s) => ({
        nodes: s.nodes.map((n) => ({ ...n, data: { ...n.data, status: 'idle' as NodeStatus } })),
        edges: s.edges.map((e) => ({ ...e, data: { ...(e.data ?? {}), running: false } })),
        runtime: { running: false, logs: [] },
      })),

    clearLogs: () => set((s) => ({ runtime: { ...s.runtime, logs: [] } })),
  };
});
