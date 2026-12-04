import React, { useCallback, useMemo } from 'react';
import ReactFlow, {
  Background,
  BackgroundVariant,
  Connection,
  Controls,
  EdgeTypes,
  MiniMap,
  NodeTypes,
  ReactFlowProvider,
} from 'reactflow';

import { colorHex, NODE_COLORS } from '../lib/colors';
import { KIND_META, PALETTE_ORDER } from '../lib/templates';
import { setRfInstance } from '../lib/rf';
import { useWorkflowStore } from '../lib/store';
import type { WorkflowNodeData } from '../lib/types';
import ColoredEdge from './ColoredEdge';
import NodeCard from './NodeCard';

const nodeTypes: NodeTypes = Object.fromEntries(
  PALETTE_ORDER.map((kind) => [kind, NodeCard]),
) as unknown as NodeTypes;

const edgeTypes: EdgeTypes = { colored: ColoredEdge };

function CanvasInner() {
  const nodes = useWorkflowStore((s) => s.nodes);
  const edges = useWorkflowStore((s) => s.edges);
  const applyNodeChanges = useWorkflowStore((s) => s.applyNodeChanges);
  const applyEdgeChanges = useWorkflowStore((s) => s.applyEdgeChanges);
  const connect = useWorkflowStore((s) => s.connect);
  const setActive = useWorkflowStore((s) => s.setActive);
  const pushHistory = useWorkflowStore((s) => s.pushHistory);
  const addNode = useWorkflowStore((s) => s.addNode);

  const isValidConnection = useCallback(
    (c: Connection) => {
      if (!c.source || !c.target || c.source === c.target) return false;
      return !edges.some(
        (e) =>
          e.source === c.source &&
          e.target === c.target &&
          (e.sourceHandle ?? 'out') === (c.sourceHandle ?? 'out'),
      );
    },
    [edges],
  );

  const onDrop = useCallback(
    (event: React.DragEvent) => {
      event.preventDefault();
      const kind = event.dataTransfer.getData('application/reactflow-kind');
      if (!kind || !PALETTE_ORDER.includes(kind as never)) return;
      const bounds = event.currentTarget.getBoundingClientRect();
      const position = {
        x: event.clientX - bounds.left - 130,
        y: event.clientY - bounds.top - 60,
      };
      addNode(kind as never, position);
    },
    [addNode],
  );

  const miniMapColor = useCallback(
    (node: { data?: unknown }) => colorHex((node.data as WorkflowNodeData)?.color ?? '#64748b'),
    [],
  );

  const markers = useMemo(() => [...NODE_COLORS, { id: 'default', hex: '#64748b' }], []);

  return (
    <div className="wf-canvas">
      <svg className="wf-markers" aria-hidden>
        <defs>
          {markers.map((c) => (
            <marker
              key={c.id}
              id={`arrow-${c.id}`}
              viewBox="0 0 10 10"
              refX="9"
              refY="5"
              markerWidth="7"
              markerHeight="7"
              orient="auto-start-reverse"
            >
              <path d="M 0 0 L 10 5 L 0 10 z" fill={c.hex} />
            </marker>
          ))}
        </defs>
      </svg>

      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        defaultEdgeOptions={{ type: 'colored' }}
        onInit={setRfInstance}
        onNodesChange={applyNodeChanges}
        onEdgesChange={applyEdgeChanges}
        onConnect={connect}
        isValidConnection={isValidConnection as never}
        onNodeClick={(_, node) => setActive(node.id, null)}
        onEdgeClick={(_, edge) => setActive(null, edge.id)}
        onPaneClick={() => setActive(null, null)}
        onNodeDragStart={() => pushHistory()}
        onDrop={onDrop}
        onDragOver={(e) => {
          e.preventDefault();
          e.dataTransfer.dropEffect = 'move';
        }}
        deleteKeyCode={null}
        selectionKeyCode="Shift"
        multiSelectionKeyCode={['Control', 'Meta']}
        minZoom={0.25}
        maxZoom={2}
        fitView
        fitViewOptions={{ padding: 0.2 }}
        proOptions={{ hideAttribution: false }}
        connectionLineStyle={{ stroke: '#64748b', strokeWidth: 2 }}
        snapToGrid
        snapGrid={[16, 16]}
      >
        <Background variant={BackgroundVariant.Dots} gap={22} size={1.5} color="#cbd5e1" />
        <Controls position="bottom-left" showInteractive={false} />
        <MiniMap
          pannable
          zoomable
          position="bottom-right"
          nodeColor={miniMapColor}
          maskColor="rgba(255, 255, 255, 0.78)"
          style={{ background: '#f8fafc' }}
        />
      </ReactFlow>

      <div className="wf-canvas-hint">
        <span>
          <b>Drag</b> from palette to add
        </span>
        <span>
          <b>Shift + drag</b> box-select
        </span>
        <span>
          <b>Ctrl+D</b> duplicate
        </span>
        <span>
          <b>Ctrl+Z / Ctrl+Y</b> undo / redo
        </span>
        <span>
          <b>Del</b> delete
        </span>
      </div>
      <div className="wf-canvas-count">
        {nodes.length} nodes · {edges.length} connections ·{' '}
        {KIND_META.trigger.title}: {nodes.filter((n) => n.type === 'trigger').length}
      </div>
    </div>
  );
}

export default function Canvas() {
  return (
    <ReactFlowProvider>
      <CanvasInner />
    </ReactFlowProvider>
  );
}
