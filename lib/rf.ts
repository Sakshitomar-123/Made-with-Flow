import type { ReactFlowInstance } from 'reactflow';
import type { WFEdge, WFNode } from './types';

type Instance = ReactFlowInstance<WFNode, WFEdge>;

let instance: Instance | null = null;

/** The builder registers its ReactFlow instance here so toolbar buttons
 *  (fit view, zoom to node, screen → flow coordinates) can use it. */
export function setRfInstance(i: Instance | null): void {
  instance = i;
}

export function getRfInstance(): Instance | null {
  return instance;
}

export function screenToFlow(x: number, y: number): { x: number; y: number } {
  const i = instance;
  if (i && typeof i.screenToFlowPosition === 'function') {
    return i.screenToFlowPosition({ x, y });
  }
  return { x, y };
}
