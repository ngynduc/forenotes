import { useState } from "react";
import { BaseEdge, EdgeLabelRenderer, getSmoothStepPath, useInternalNode, type EdgeProps } from "@xyflow/react";

import { edgeAttachment } from "../edgeGeometry";

export function LabeledEdge({
  source,
  target,
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  data,
  selected,
}: EdgeProps) {
  const sourceNode = useInternalNode(source);
  const targetNode = useInternalNode(target);
  const attachment = sourceNode && targetNode ? edgeAttachment(
    { ...sourceNode.internals.positionAbsolute, width: sourceNode.measured.width ?? sourceNode.width ?? 240, height: sourceNode.measured.height ?? sourceNode.height ?? 84 },
    { ...targetNode.internals.positionAbsolute, width: targetNode.measured.width ?? targetNode.width ?? 240, height: targetNode.measured.height ?? targetNode.height ?? 84 },
  ) : { sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition };
  const [edgePath, labelX, labelY] = getSmoothStepPath({ ...attachment, borderRadius: 12, offset: 24 });

  const edgeData = (data ?? {}) as {
    label?: string;
    isConnected?: boolean;
    isDimmed?: boolean;
    derived?: boolean;
  };
  const label = edgeData.label || "";
  const isConnected = Boolean(edgeData.isConnected);
  const isDimmed = Boolean(edgeData.isDimmed);

  const [hovered, setHovered] = useState(false);
  const showLabel = Boolean(label) && (selected || isConnected || hovered);

  return (
    <g onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}>
      <BaseEdge
        id={id}
        path={edgePath}
        interactionWidth={20}
        style={{
          strokeDasharray: edgeData.derived ? "6 4" : undefined,
          stroke: selected || isConnected ? "var(--color-primary)" : "var(--color-border-strong)",
          strokeWidth: selected || isConnected ? 2.5 : 1,
          strokeOpacity: isDimmed ? 0.2 : 1,
          transition: "stroke 150ms ease, stroke-width 150ms ease, stroke-opacity 150ms ease",
        }}
      />
      {showLabel && (
        <EdgeLabelRenderer>
          <div
            style={{
              position: "absolute",
              transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
              pointerEvents: "all",
            }}
            className="rounded bg-[var(--color-surface)] border border-[var(--color-border)] px-1 py-0.5 text-[11px] text-[var(--color-text-muted)]"
          >
            {label}
          </div>
        </EdgeLabelRenderer>
      )}
    </g>
  );
}
