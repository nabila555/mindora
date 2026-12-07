import type { NoteKind } from "@/features/notes/types";

export type Point = { x: number; y: number };

/** A note as shown in link lists and on the graph. `title` is display-ready. */
export type LinkedNote = { id: string; kind: NoteKind; title: string };

export type GraphNode = LinkedNote & { position: Point | null };
export type GraphEdge = { id: string; source: string; target: string };

export type GraphData = {
  nodes: GraphNode[];
  edges: GraphEdge[];
  /** True when the user has more notes than the graph shows. */
  truncated: boolean;
};
