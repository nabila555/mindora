"use client";

import { Handle, Position, useConnection, type Node, type NodeProps } from "@xyflow/react";
import { memo } from "react";

import { KIND_ICONS } from "@/features/notes/kind-icons";
import { KIND_LABELS, type NoteKind } from "@/features/notes/types";
import { cn } from "@/lib/utils";

export type NoteNodeData = { title: string; kind: NoteKind };
export type NoteFlowNode = Node<NoteNodeData, "note">;

const KIND_ACCENTS: Record<NoteKind, string> = {
  note: "border-l-brand",
  idea: "border-l-warning",
  bookmark: "border-l-success",
  journal: "border-l-muted-foreground",
};

/**
 * A note on the graph. Dragging the dot on its right starts a link. While a
 * link is being dragged from another note, the whole card accepts it.
 */
export const NoteNode = memo(function NoteNode({ id, data, selected }: NodeProps<NoteFlowNode>) {
  const Icon = KIND_ICONS[data.kind];
  const isDropTarget = useConnection((connection) =>
    connection.inProgress ? connection.fromNode.id !== id : false,
  );

  return (
    <div
      className={cn(
        "relative flex w-48 items-center gap-2 rounded-lg border border-l-4 bg-card px-3 py-2 text-sm text-card-foreground shadow-xs",
        KIND_ACCENTS[data.kind],
        selected && "ring-2 ring-ring",
        isDropTarget && "ring-2 ring-brand/40",
      )}
    >
      <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      <span className="sr-only">{KIND_LABELS[data.kind]}: </span>
      <span className="truncate">{data.title}</span>
      <Handle
        type="target"
        position={Position.Left}
        isConnectableStart={false}
        className="graph-drop-target"
        style={{ pointerEvents: isDropTarget ? "all" : "none" }}
        aria-hidden
      />
      <Handle
        type="source"
        position={Position.Right}
        className="graph-handle"
        aria-label={`Drag to link “${data.title}” to another note`}
      />
    </div>
  );
});
