import React, { memo } from 'react';
import { EdgeLabelRenderer, EdgeProps, getSmoothStepPath } from 'reactflow';

import { colorHex, hexToRgba } from '../lib/colors';
import { useWorkflowStore } from '../lib/store';
import type { EdgeData } from '../lib/types';

type Props = EdgeProps<EdgeData>;

function ColoredEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  data,
  selected,
  markerEnd,
}: Props) {
  const deleteElements = useWorkflowStore((s) => s.deleteElements);
  const color = colorHex(data?.color ?? '#64748b');
  const [path, labelX, labelY] = getSmoothStepPath({
    sourceX,
    sourceY,
    targetX,
    targetY,
    sourcePosition,
    targetPosition,
    borderRadius: 16,
  });

  const animated = data?.running || data?.animated;

  return (
    <>
      <path
        id={id}
        d={path}
        fill="none"
        stroke={color}
        strokeWidth={selected ? 3.5 : 2}
        strokeOpacity={data?.running ? 1 : 0.85}
        className={`wf-edge-path ${animated ? 'is-animated' : ''} ${selected ? 'is-selected' : ''}`}
        markerEnd={markerEnd}
      />
      <EdgeLabelRenderer>
        <div
          className={`wf-edge-label ${selected ? 'is-selected' : ''}`}
          style={{
            transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
            ['--c' as string]: color,
            ['--cbg' as string]: hexToRgba(color, 0.14),
          }}
        >
          <span className="wf-edge-label-text">{data?.label || ''}</span>
          {selected ? (
            <button
              type="button"
              className="wf-edge-del"
              title="Delete connection"
              onClick={(e) => {
                e.stopPropagation();
                deleteElements([], [id]);
              }}
            >
              ✕
            </button>
          ) : null}
        </div>
      </EdgeLabelRenderer>
    </>
  );
}

export default memo(ColoredEdge);
