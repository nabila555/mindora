import type { Point } from "./types";

export type Rect = { x: number; y: number; width: number; height: number };

export function centerOf(rect: Rect): Point {
  return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
}

/**
 * Where the line from the centre of `rect` towards `toward` leaves the
 * rectangle. Links are drawn between these points, so they meet the edge of
 * each note instead of a fixed handle.
 */
export function borderPoint(rect: Rect, toward: Point): Point {
  const center = centerOf(rect);
  const dx = toward.x - center.x;
  const dy = toward.y - center.y;
  if (dx === 0 && dy === 0) return center;

  const scaleX = dx === 0 ? Infinity : rect.width / 2 / Math.abs(dx);
  const scaleY = dy === 0 ? Infinity : rect.height / 2 / Math.abs(dy);
  const scale = Math.min(scaleX, scaleY);
  return { x: center.x + dx * scale, y: center.y + dy * scale };
}
