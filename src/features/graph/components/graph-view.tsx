"use client";

import "@xyflow/react/style.css";

import {
  Background,
  ConnectionMode,
  Controls,
  MiniMap,
  Panel,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type Connection,
  type Edge,
  type OnEdgesChange,
  type OnNodeDrag,
  type OnNodesChange,
} from "@xyflow/react";
import { ExternalLink, RotateCcw } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import { selectClassName } from "@/lib/form-styles";
import { cn } from "@/lib/utils";

import {
  linkNotesAction,
  resetGraphLayoutAction,
  saveGraphPositionsAction,
  unlinkNotesAction,
} from "../actions";
import { layoutGraph } from "../layout";
import { MAX_POSITIONS_PER_SAVE } from "../schemas";
import type { GraphData, GraphEdge, GraphNode, Point } from "../types";
import { FloatingEdge } from "./floating-edge";
import { NoteNode, type NoteFlowNode } from "./note-node";

const nodeTypes = { note: NoteNode };
const edgeTypes = { floating: FloatingEdge };
const SAVE_DELAY = 500;
const DELETE_KEYS = ["Backspace", "Delete"];
const FIT_VIEW_OPTIONS = { padding: 0.2, maxZoom: 1.2 };
const ARIA_LABELS = {
  "node.a11yDescription.default":
    "Press Enter or Space to select this note, then use the arrow keys to move it. Its details appear in the panel above the graph.",
  "edge.a11yDescription.default":
    "A link between two notes. Press Enter to select it, then Delete or Backspace to remove it.",
  "controls.ariaLabel": "Graph controls",
  "minimap.ariaLabel": "Overview of the graph",
};
const PENDING_PREFIX = "pending:";

function pair(a: string, b: string) {
  return a < b ? `${a}:${b}` : `${b}:${a}`;
}

function toFlowNodes(nodes: GraphNode[], positions: Map<string, Point>): NoteFlowNode[] {
  return nodes.map((node) => ({
    id: node.id,
    type: "note",
    position: positions.get(node.id) ?? { x: 0, y: 0 },
    data: { title: node.title, kind: node.kind },
    deletable: false,
  }));
}

function toFlowEdge(edge: GraphEdge): Edge {
  return { id: edge.id, source: edge.source, target: edge.target, type: "floating" };
}

function layout(nodes: GraphNode[], edges: GraphEdge[], useSaved: boolean) {
  const fixed = new Map<string, Point>();
  if (useSaved) {
    for (const node of nodes) if (node.position) fixed.set(node.id, node.position);
  }
  return layoutGraph({ ids: nodes.map((node) => node.id), edges, fixed });
}

async function savePositions(positions: { noteId: string; x: number; y: number }[]) {
  for (let start = 0; start < positions.length; start += MAX_POSITIONS_PER_SAVE) {
    const result = await saveGraphPositionsAction(
      positions.slice(start, start + MAX_POSITIONS_PER_SAVE),
    );
    // A note deleted in another tab can't be placed; the next load drops it.
    if (!result.ok && result.error.code !== "NOT_FOUND") return false;
  }
  return true;
}

export function GraphView(props: GraphData) {
  return (
    <ReactFlowProvider>
      <Graph {...props} />
    </ReactFlowProvider>
  );
}

function Graph({ nodes: graphNodes, edges: graphEdges, truncated }: GraphData) {
  const router = useRouter();
  const { setCenter } = useReactFlow<NoteFlowNode>();
  const findId = useId();

  const [nodes, setNodes] = useState<NoteFlowNode[]>(() =>
    toFlowNodes(graphNodes, layout(graphNodes, graphEdges, true)),
  );
  const [edges, setEdges] = useState<Edge[]>(() => graphEdges.map(toFlowEdge));
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const titles = useMemo(
    () => new Map(graphNodes.map((node) => [node.id, node.title])),
    [graphNodes],
  );

  // Notes placed by the layout get their position saved, so the graph stays put
  // when notes are added later.
  const initialPlaced = useRef(nodes);
  useEffect(() => {
    const placed = new Set(graphNodes.filter((node) => !node.position).map((node) => node.id));
    if (placed.size === 0) return;
    void savePositions(
      initialPlaced.current
        .filter((node) => placed.has(node.id))
        .map((node) => ({ noteId: node.id, ...node.position })),
    );
  }, [graphNodes]);

  // Positions from drags are saved together, shortly after the last one.
  const pendingPositions = useRef(new Map<string, Point>());
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flushPositions = useCallback(async () => {
    saveTimer.current = null;
    const batch = [...pendingPositions.current].map(([noteId, point]) => ({ noteId, ...point }));
    pendingPositions.current.clear();
    if (batch.length === 0) return;
    if (!(await savePositions(batch))) toast.error("The layout couldn't be saved.");
  }, []);

  useEffect(
    () => () => {
      if (saveTimer.current) {
        clearTimeout(saveTimer.current);
        void flushPositions();
      }
    },
    [flushPositions],
  );

  const onNodesChange: OnNodesChange<NoteFlowNode> = useCallback(
    (changes) => setNodes((current) => changes.applyTo(current)),
    [],
  );
  const onEdgesChange: OnEdgesChange = useCallback(
    (changes) => setEdges((current) => changes.applyTo(current)),
    [],
  );

  const onNodeDragStop: OnNodeDrag<NoteFlowNode> = useCallback(
    (_event, _node, dragged) => {
      for (const node of dragged) {
        pendingPositions.current.set(node.id, {
          x: Math.round(node.position.x),
          y: Math.round(node.position.y),
        });
      }
      if (saveTimer.current) clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(() => void flushPositions(), SAVE_DELAY);
    },
    [flushPositions],
  );

  const connect = useCallback(async (source: string, target: string) => {
    const pendingId = `${PENDING_PREFIX}${pair(source, target)}`;
    setEdges((current) => [...current, { id: pendingId, source, target, type: "floating" }]);

    const result = await linkNotesAction({ sourceId: source, targetId: target });
    if (result.ok) {
      setEdges((current) =>
        current.map((edge) => (edge.id === pendingId ? { ...edge, id: result.data.id } : edge)),
      );
    } else {
      setEdges((current) => current.filter((edge) => edge.id !== pendingId));
      toast.error(result.error.message);
    }
  }, []);

  const isValidConnection = useCallback(
    (connection: Connection | Edge) =>
      connection.source !== connection.target &&
      !edges.some(
        (edge) => pair(edge.source, edge.target) === pair(connection.source, connection.target),
      ),
    [edges],
  );

  const onConnect = useCallback(
    (connection: Connection) => void connect(connection.source, connection.target),
    [connect],
  );

  const onEdgesDelete = useCallback(
    (deleted: Edge[]) => {
      for (const edge of deleted) {
        // A link that is still being created can't be removed yet.
        if (edge.id.startsWith(PENDING_PREFIX)) {
          setEdges((current) => [...current, edge]);
          continue;
        }
        void unlinkNotesAction({ sourceId: edge.source, targetId: edge.target }).then((result) => {
          if (!result.ok) {
            setEdges((current) => [...current, edge]);
            toast.error(result.error.message);
            return;
          }
          const from = titles.get(edge.source) ?? "a note";
          const to = titles.get(edge.target) ?? "a note";
          toast.success(`Unlinked “${from}” and “${to}”`, {
            action: { label: "Undo", onClick: () => void connect(edge.source, edge.target) },
          });
        });
      }
    },
    [connect, titles],
  );

  const onSelectionChange = useCallback(({ nodes: selectedNodes }: { nodes: NoteFlowNode[] }) => {
    setSelectedId(selectedNodes.length === 1 ? selectedNodes[0]!.id : null);
  }, []);

  const onNodeDoubleClick = useCallback(
    (_event: React.MouseEvent, node: NoteFlowNode) => router.push(`/notes/${node.id}`),
    [router],
  );

  function focusNote(id: string) {
    const node = nodes.find((candidate) => candidate.id === id);
    if (!node) return;
    setNodes((current) =>
      current.map((item) =>
        Boolean(item.selected) === (item.id === id) ? item : { ...item, selected: item.id === id },
      ),
    );
    setSelectedId(id);
    void setCenter(
      node.position.x + (node.measured?.width ?? 192) / 2,
      node.position.y + (node.measured?.height ?? 40) / 2,
      { zoom: 1.2, duration: 400 },
    );
  }

  async function resetLayout() {
    const result = await resetGraphLayoutAction();
    if (!result.ok) throw new Error(result.error.message);
    const positions = layout(graphNodes, graphEdges, false);
    setNodes((current) =>
      current.map((node) => ({ ...node, position: positions.get(node.id) ?? node.position })),
    );
    toast.success("Layout reset");
    await savePositions([...positions].map(([noteId, point]) => ({ noteId, ...point })));
  }

  const selected = selectedId ? nodes.find((node) => node.id === selectedId) : undefined;
  const linkCount = selected
    ? edges.filter((edge) => edge.source === selected.id || edge.target === selected.id).length
    : 0;
  const sortedNodes = useMemo(
    () => [...graphNodes].sort((a, b) => a.title.localeCompare(b.title)),
    [graphNodes],
  );

  return (
    <div className="flex flex-col gap-2">
      <div
        className="graph-canvas relative h-[calc(100svh-13rem)] min-h-[28rem] overflow-hidden rounded-xl border bg-card"
        role="region"
        aria-label="Knowledge graph"
      >
        <ReactFlow<NoteFlowNode>
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onNodeDragStop={onNodeDragStop}
          onConnect={onConnect}
          onEdgesDelete={onEdgesDelete}
          isValidConnection={isValidConnection}
          onSelectionChange={onSelectionChange}
          onNodeDoubleClick={onNodeDoubleClick}
          connectionMode={ConnectionMode.Loose}
          connectionRadius={40}
          deleteKeyCode={DELETE_KEYS}
          minZoom={0.1}
          maxZoom={2}
          fitView
          fitViewOptions={FIT_VIEW_OPTIONS}
          onlyRenderVisibleElements={nodes.length > 200}
          ariaLabelConfig={ARIA_LABELS}
        >
          <Background gap={24} />
          <Controls showInteractive={false} />
          <MiniMap pannable zoomable className="hidden md:block" />

          <Panel position="top-left" className="flex flex-wrap items-center gap-2">
            <label htmlFor={findId} className="sr-only">
              Find a note
            </label>
            <select
              id={findId}
              className={cn(selectClassName, "h-8 w-56 bg-background")}
              value=""
              onChange={(event) => event.target.value && focusNote(event.target.value)}
            >
              <option value="">Find a note…</option>
              {sortedNodes.map((node) => (
                <option key={node.id} value={node.id}>
                  {node.title}
                </option>
              ))}
            </select>
            <ConfirmDialog
              trigger={
                <Button type="button" variant="outline" size="sm" className="bg-background">
                  <RotateCcw aria-hidden />
                  Reset layout
                </Button>
              }
              title="Reset the layout?"
              description="Every note goes back to an automatic position. Your links are kept."
              confirmLabel="Reset layout"
              onConfirm={resetLayout}
            />
          </Panel>

          {selected ? (
            <Panel
              position="top-right"
              className="w-64 rounded-lg border bg-popover p-3 text-sm text-popover-foreground shadow-md"
              aria-live="polite"
            >
              <p className="truncate font-medium">{selected.data.title}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {linkCount === 1 ? "1 link" : `${linkCount} links`}
              </p>
              <Button asChild size="sm" className="mt-3 w-full">
                <Link href={`/notes/${selected.id}`}>
                  <ExternalLink aria-hidden />
                  Open note
                </Link>
              </Button>
            </Panel>
          ) : null}
        </ReactFlow>
      </div>
      <p className="text-xs text-muted-foreground">
        Drag notes to arrange them. Drag from the dot on a note onto another note to link them.
        Select a link (click it, or Tab to it and press Enter) and press Delete to remove it.
        Double-click a note to open it.
        {truncated ? " Showing your most recently edited notes." : null}
      </p>
    </div>
  );
}
