import dagre from 'dagre';
import type { WFEdge, WFNode } from './types';

const NODE_W = 260;
const NODE_H = 130;

/**
 * Auto layout with dagre (left-to-right layered graph).
 * Returns new node positions; edges are left untouched.
 */
export function autoLayout(nodes: WFNode[], edges: WFEdge[]): Map<string, { x: number; y: number }> {
  const g = new dagre.graphlib.Graph();
  g.setDefaultEdgeLabel(() => ({}));
  g.setGraph({ rankdir: 'LR', nodesep: 60, ranksep: 140, marginx: 40, marginy: 40 });

  nodes.forEach((n) => g.setNode(n.id, { width: NODE_W, height: NODE_H }));
  edges.forEach((e) => {
    if (g.hasNode(e.source) && g.hasNode(e.target)) g.setEdge(e.source, e.target);
  });

  dagre.layout(g);

  const positions = new Map<string, { x: number; y: number }>();
  nodes.forEach((n) => {
    const laid = g.node(n.id);
    if (laid) {
      positions.set(n.id, {
        x: laid.x - NODE_W / 2,
        y: laid.y - NODE_H / 2,
      });
    }
  });
  return positions;
}
