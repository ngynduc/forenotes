import { useMemo, useCallback, useEffect, useRef, useState, memo } from "react";
import {
  ReactFlow,
  Background,
  Controls,
  Panel,
  type ReactFlowInstance,
  MiniMap,
  type Node,
  type Edge,
  useNodesState,
  useEdgesState,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { EntityNode } from "./nodes/EntityNode";
import { LabeledEdge } from "./edges/LabeledEdge";
import { Button } from "@/components/ui/Button";
import { layoutFocused, placeNewNodes } from "./layout";
import { useGraph } from "@/hooks/use-graph";
import { useGraphStore } from "@/stores/graph-store";
import { NodeInspector } from "./NodeInspector";
import type { GraphNode } from "@shared/graph-types";
import { filterSupportingTimelineEvents, filterToFocusedFinding } from "./graphVisibility";
import { edgeAttachment } from "./edgeGeometry";
import { QueryState } from "@/components/shared/QueryState";
import { useTheme } from "@/providers/ThemeProvider";
import { SEVERITIES, severityColor } from "@/components/shared/SeverityBadge";

const nodeTypes = { entity: memo(EntityNode) };
const edgeTypes = { labeled: memo(LabeledEdge) };

type EntityFlowNodeData = GraphNode & Record<string, unknown> & {
  label: string;
  isSelected?: boolean;
  isConnected?: boolean;
  isDimmed?: boolean;
  supportingCount?: number;
  isExpanded?: boolean;
};

type LabeledEdgeData = Record<string, unknown> & {
  label: string;
  isConnected?: boolean;
  isDimmed?: boolean;
};

type EntityFlowNode = Node<EntityFlowNodeData>;
type LabeledFlowEdge = Edge<LabeledEdgeData>;

export function RelationshipGraph() {
  const { data: rawData, isLoading, isError, error, refetch } = useGraph();
  const [expandedPrimaryEventIds, setExpandedPrimaryEventIds] = useState<Set<string>>(() => new Set());
  const [focusedFindingId, setFocusedFindingId] = useState<string | null>(null);
  const data = useMemo(() => {
    if (!rawData) return undefined;
    const focused = filterToFocusedFinding(rawData, focusedFindingId, expandedPrimaryEventIds);
    return filterSupportingTimelineEvents(focused, expandedPrimaryEventIds);
  }, [rawData, focusedFindingId, expandedPrimaryEventIds]);
  const scopeRef = useRef("");
  const measuredLayoutDone = useRef(false);
  const flowRef = useRef<ReactFlowInstance<EntityFlowNode, LabeledFlowEdge> | null>(null);
  const selectedNodeId = useGraphStore((s) => s.selectedNodeId);
  const setSelectedNode = useGraphStore((s) => s.setSelectedNode);
  const { theme } = useTheme();

  useEffect(() => {
    setExpandedPrimaryEventIds(new Set());
    setFocusedFindingId(null);
  }, [rawData?.incidentId]);

  useEffect(() => {
    if (data && selectedNodeId && !data.nodes.some((node) => node.id === selectedNodeId)) {
      setSelectedNode(null);
    }
  }, [data, selectedNodeId, setSelectedNode]);

  // Computed once and shared by the base nodes and the position-preserving layout effect below.
  const focusedLayout = useMemo(
    () => (data ? layoutFocused(data.nodes, data.edges, focusedFindingId) : []),
    [data, focusedFindingId]
  );

  const { nodes: baseNodes, edges: baseEdges } = useMemo(() => {
    if (!data) return { nodes: [], edges: [] };

    const layout = focusedLayout;

    const graphNodes = new Map(data.nodes.map((node) => [node.id, node]));
    const layoutById = new Map(layout.map((node) => [node.id, node]));
    const supportingCounts = new Map<string, number>();
    for (const node of rawData?.nodes ?? []) {
      const primaryEventId = node.metadata?.primaryEventId;
      if (node.type === "timeline_event" && typeof primaryEventId === "string") {
        supportingCounts.set(primaryEventId, (supportingCounts.get(primaryEventId) ?? 0) + 1);
      }
    }
    const nodes: EntityFlowNode[] = layout.map((ln) => {
      const gn = graphNodes.get(ln.id)!;
      return {
        id: ln.id,
        type: "entity",
        position: { x: ln.x, y: ln.y },
        style: { width: ln.width, minHeight: 84 },
        data: {
          ...gn,
          label: gn.label,
          supportingCount: supportingCounts.get(gn.entityId) ?? 0,
          isExpanded: expandedPrimaryEventIds.has(gn.entityId),
        },
      };
    });

    const edges: LabeledFlowEdge[] = data.edges.map((e) => {
      const sourceNode = layoutById.get(e.source);
      const targetNode = layoutById.get(e.target);
      const attachment = sourceNode && targetNode ? edgeAttachment(sourceNode, targetNode) : undefined;
      return {
        id: e.id,
        source: e.source,
        target: e.target,
        sourceHandle: attachment ? `source-${attachment.sourcePosition}` : undefined,
        targetHandle: attachment ? `target-${attachment.targetPosition}` : undefined,
        type: "labeled",
        data: { ...e, label: e.label },
        animated: e.derived,
      };
    });

    return { nodes, edges };
  }, [data, focusedLayout, expandedPrimaryEventIds, rawData?.nodes]);

  const [flowNodes, setFlowNodes, onNodesChange] = useNodesState<EntityFlowNode>(baseNodes);
  const [flowEdges, setFlowEdges, onEdgesChange] = useEdgesState<LabeledFlowEdge>(baseEdges);

  useEffect(() => {
    // Query-key changes briefly have no data; retain positions through that
    // loading interval and reset only when a different incident/mode arrives.
    if (!data) return;
    // Re-lay out from scratch when the visible set changes, so revealed nodes never land on kept ones.
    const scope = `${data.incidentId}:${data.mode}:${focusedFindingId}:${[...expandedPrimaryEventIds].sort().join(",")}`;
    const sameScope = scope === scopeRef.current;
    if (!sameScope) measuredLayoutDone.current = false;
    scopeRef.current = scope;
    setFlowNodes((currentNodes) => {
      const current = sameScope ? currentNodes : [];
      const currentById = new Map(current.map((node) => [node.id, node]));
      const toLayoutNode = (node: EntityFlowNode) => ({
        id: node.id, type: node.data.type, ...node.position,
        width: node.measured?.width ?? 240,
        height: node.measured?.height ?? 84,
      });
      const placements = placeNewNodes(focusedLayout, current.map(toLayoutNode));
      const positions = new Map(placements.map((node) => [node.id, { x: node.x, y: node.y }]));
      return baseNodes.map((node) => ({
        ...node,
        measured: currentById.get(node.id)?.measured,
        position: positions.get(node.id) ?? node.position,
      }));
    });
  }, [baseNodes, data, focusedFindingId, focusedLayout, expandedPrimaryEventIds, setFlowNodes]);

  const applyLayout = useCallback(() => {
    if (!data) return;
    const dimensions = new Map(flowNodes.flatMap((node) => node.measured?.width && node.measured?.height
      ? [[node.id, { width: node.measured.width, height: node.measured.height }] as const] : []));
    const positions = new Map(layoutFocused(data.nodes, data.edges, focusedFindingId, dimensions).map((node) => [node.id, { x: node.x, y: node.y }]));
    measuredLayoutDone.current = true;
    setFlowNodes((current) => current.map((node) => ({ ...node, position: positions.get(node.id) ?? node.position })));
    requestAnimationFrame(() => void flowRef.current?.fitView({ padding: 0.2 }));
  }, [data, flowNodes, focusedFindingId, setFlowNodes]);

  useEffect(() => {
    const ids = new Set(data?.nodes.map((node) => node.id));
    if (!measuredLayoutDone.current && flowNodes.length && flowNodes.length === ids.size &&
        flowNodes.every((node) => ids.has(node.id) && node.measured?.width && node.measured?.height)) {
      applyLayout();
    }
  }, [data, flowNodes, applyLayout]);

  useEffect(() => {
    setFlowEdges(baseEdges);
  }, [baseEdges, setFlowEdges]);

  const { connectedNodeIds, connectedEdgeIds } = useMemo(() => {
    const nodeIds = new Set<string>();
    const edgeIds = new Set<string>();

    if (!selectedNodeId) {
      return { connectedNodeIds: nodeIds, connectedEdgeIds: edgeIds };
    }

    baseEdges.forEach((edge) => {
      if (edge.source !== selectedNodeId && edge.target !== selectedNodeId) {
        return;
      }

      edgeIds.add(edge.id);
      if (edge.source !== selectedNodeId) nodeIds.add(edge.source);
      if (edge.target !== selectedNodeId) nodeIds.add(edge.target);
    });

    return { connectedNodeIds: nodeIds, connectedEdgeIds: edgeIds };
  }, [baseEdges, selectedNodeId]);

  useEffect(() => {
    const hasSelection = Boolean(selectedNodeId);

    setFlowNodes((currentNodes) =>
      currentNodes.map((node) => {
        const isSelected = node.id === selectedNodeId;
        const isConnected = connectedNodeIds.has(node.id);
        const isDimmed = hasSelection && !isSelected && !isConnected;
        const d = node.data as { isSelected?: boolean; isConnected?: boolean; isDimmed?: boolean };
        if (Boolean(node.selected) === isSelected && Boolean(d.isSelected) === isSelected && Boolean(d.isConnected) === isConnected && Boolean(d.isDimmed) === isDimmed) {
          return node;
        }

        return {
          ...node,
          selected: isSelected,
          data: {
            ...node.data,
            isSelected,
            isConnected,
            isDimmed: hasSelection && !isSelected && !isConnected,
          },
        };
      })
    );

    setFlowEdges((currentEdges) =>
      currentEdges.map((edge) => {
        const isConnected = connectedEdgeIds.has(edge.id);
        const isDimmed = hasSelection && !isConnected;
        if (Boolean(edge.data?.isConnected) === isConnected && Boolean(edge.data?.isDimmed) === isDimmed) {
          return edge;
        }

        return {
          ...edge,
          data: {
            ...(edge.data ?? {}),
            label: edge.data?.label ?? "",
            isConnected,
            isDimmed: hasSelection && !isConnected,
          },
        };
      })
    );
  }, [connectedEdgeIds, connectedNodeIds, selectedNodeId, setFlowEdges, setFlowNodes]);

  const onNodeClick = useCallback(
    (_: React.MouseEvent, node: EntityFlowNode) => {
      setSelectedNode(node.id);
      if (node.data.type === "finding") {
        setFocusedFindingId((current) => (current === node.id ? null : node.id));
        setExpandedPrimaryEventIds(new Set());
      }
      if (node.data.type === "timeline_event" && node.data.metadata?.eventRole !== "supporting" && node.data.supportingCount) {
        setExpandedPrimaryEventIds((current) => {
          const next = new Set(current);
          if (next.has(node.data.entityId)) next.delete(node.data.entityId);
          else next.add(node.data.entityId);
          return next;
        });
      }
    },
    [setSelectedNode]
  );

  const onNodeDragStart = useCallback(
    (_: React.MouseEvent, node: EntityFlowNode) => {
      measuredLayoutDone.current = true;
      setSelectedNode(node.id);
    },
    [setSelectedNode]
  );

  const onPaneClick = useCallback(() => {
    setSelectedNode(null);
    setFocusedFindingId(null);
  }, [setSelectedNode]);

  if (isLoading || isError) {
    return <QueryState isLoading={isLoading} isError={isError} error={error} onRetry={() => void refetch()}>{null}</QueryState>;
  }

  return (
    <div className="flex gap-4">
      <div className="min-w-0 flex-1">
        <div className="h-[calc(100vh-200px)] rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)]">
          <ReactFlow<EntityFlowNode, LabeledFlowEdge>
            nodes={flowNodes}
            edges={flowEdges}
            nodeTypes={nodeTypes}
            edgeTypes={edgeTypes}
            onInit={(instance) => { flowRef.current = instance; }}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onNodeClick={onNodeClick}
            onNodeDragStart={onNodeDragStart}
            onPaneClick={onPaneClick}
            fitView
            minZoom={0.1}
            maxZoom={2}
            nodesDraggable
            colorMode={theme}
          >
            <Panel position="top-left">
              <Button size="sm" variant="outline" onClick={applyLayout}>Auto layout</Button>
            </Panel>
            <Background />
            <Controls />
            <MiniMap
              pannable
              zoomable
              nodeColor={(node) => severityColor(String((node.data as { severity?: string } | undefined)?.severity ?? ""))}
              maskColor="color-mix(in srgb, var(--color-bg) 70%, transparent)"
            />
            <Panel position="bottom-left">
              <GraphLegend />
            </Panel>
            {flowNodes.length === 0 ? (
              <Panel position="top-center">
                <p className="rounded border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text-muted)]">
                  No nodes match the current filters.
                </p>
              </Panel>
            ) : null}
          </ReactFlow>
        </div>
      </div>
      <NodeInspector />
    </div>
  );
}

function GraphLegend() {
  return (
    <div className="rounded border border-[var(--color-border)] bg-[var(--color-surface)] p-2 text-[11px] text-[var(--color-text-muted)] shadow-sm" aria-label="Graph legend">
      <p className="mb-1 font-semibold text-[var(--color-text)]">Node border = severity</p>
      <ul className="flex flex-wrap gap-x-3 gap-y-1">
        {SEVERITIES.map((severity) => (
          <li key={severity} className="flex items-center gap-1 capitalize">
            <span className="h-2.5 w-2.5 rounded-sm border-2" style={{ borderColor: severityColor(severity) }} />
            {severity}
          </li>
        ))}
      </ul>
      <p className="mt-1 flex items-center gap-1">
        <svg width="24" height="6" aria-hidden="true"><line x1="0" y1="3" x2="24" y2="3" stroke="currentColor" strokeWidth="1.5" strokeDasharray="4 3" /></svg>
        Derived relationship
      </p>
    </div>
  );
}
