"use client";

import {
  BaseEdge,
  getStraightPath,
  useInternalNode,
  type EdgeProps,
  type InternalNode,
} from "@xyflow/react";

import { borderPoint, centerOf, type Rect } from "../geometry";

function rectOf(node: InternalNode): Rect {
  return {
    ...node.internals.positionAbsolute,
    width: node.measured.width ?? 0,
    height: node.measured.height ?? 0,
  };
}

/** A straight link drawn between the borders of two notes, whatever their position. */
export function FloatingEdge({ id, source, target, style }: EdgeProps) {
  const sourceNode = useInternalNode(source);
  const targetNode = useInternalNode(target);
  if (!sourceNode || !targetNode) return null;

  const from = rectOf(sourceNode);
  const to = rectOf(targetNode);
  const start = borderPoint(from, centerOf(to));
  const end = borderPoint(to, centerOf(from));
  const [path] = getStraightPath({
    sourceX: start.x,
    sourceY: start.y,
    targetX: end.x,
    targetY: end.y,
  });

  return <BaseEdge id={id} path={path} style={style} interactionWidth={16} />;
}
