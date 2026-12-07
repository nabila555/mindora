import type { Point } from "./types";

/**
 * Places notes that have no saved position. Saved positions never move.
 *
 * A small, deterministic force layout: linked notes pull together, all notes
 * push apart, and a weak pull towards the centre keeps islands close. Notes
 * start near a placed neighbour if they have one, otherwise on a spiral, so
 * the same graph always gets the same layout.
 */

export const NODE_SPACING = 180;

type LayoutInput = {
  ids: string[];
  edges: { source: string; target: string }[];
  fixed: ReadonlyMap<string, Point>;
};

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

export function layoutGraph({ ids, edges, fixed }: LayoutInput): Map<string, Point> {
  const result = new Map<string, Point>();
  for (const id of ids) {
    const point = fixed.get(id);
    if (point) result.set(id, { ...point });
  }
  const free = ids.filter((id) => !result.has(id));
  if (free.length === 0) return result;

  const neighbours = new Map<string, string[]>();
  for (const { source, target } of edges) {
    if (source === target) continue;
    neighbours.set(source, [...(neighbours.get(source) ?? []), target]);
    neighbours.set(target, [...(neighbours.get(target) ?? []), source]);
  }

  // Start new notes to the right of whatever is already placed.
  const placed = [...result.values()];
  const origin: Point = placed.length
    ? {
        x: Math.max(...placed.map((point) => point.x)) + NODE_SPACING * 2,
        y: placed.reduce((sum, point) => sum + point.y, 0) / placed.length,
      }
    : { x: 0, y: 0 };

  free.forEach((id, index) => {
    const anchor = (neighbours.get(id) ?? []).map((other) => result.get(other)).find(Boolean);
    const angle = index * GOLDEN_ANGLE;
    if (anchor) {
      result.set(id, {
        x: anchor.x + Math.cos(angle) * NODE_SPACING,
        y: anchor.y + Math.sin(angle) * NODE_SPACING,
      });
    } else {
      const radius = NODE_SPACING * 0.6 * Math.sqrt(index + 0.5);
      result.set(id, {
        x: origin.x + Math.cos(angle) * radius,
        y: origin.y + Math.sin(angle) * radius,
      });
    }
  });

  simulate(result, new Set(free), edges);

  for (const id of free) {
    const point = result.get(id)!;
    result.set(id, { x: Math.round(point.x), y: Math.round(point.y) });
  }
  return result;
}

function simulate(
  points: Map<string, Point>,
  free: Set<string>,
  edges: { source: string; target: string }[],
) {
  const ids = [...points.keys()];
  const count = ids.length;
  // Fewer rounds for big graphs: the repulsion step is quadratic.
  const iterations = count > 300 ? 60 : count > 100 ? 150 : 300;
  const centre = { x: 0, y: 0 };
  for (const point of points.values()) {
    centre.x += point.x / count;
    centre.y += point.y / count;
  }

  for (let round = 0; round < iterations; round++) {
    const cooling = 1 - round / iterations;
    const step = NODE_SPACING * 0.1 * cooling + 1;
    const force = new Map<string, Point>(ids.map((id) => [id, { x: 0, y: 0 }]));

    for (let i = 0; i < count; i++) {
      const a = points.get(ids[i]!)!;
      for (let j = i + 1; j < count; j++) {
        const b = points.get(ids[j]!)!;
        let dx = a.x - b.x;
        let dy = a.y - b.y;
        let distance = Math.hypot(dx, dy);
        if (distance < 1) {
          // Same spot: separate them in a fixed direction, keeping the result deterministic.
          dx = (i % 2 ? 1 : -1) * (j + 1);
          dy = (j % 2 ? 1 : -1) * (i + 1);
          distance = Math.hypot(dx, dy);
        }
        if (distance > NODE_SPACING * 4) continue;
        const push = (NODE_SPACING * NODE_SPACING) / (distance * distance);
        const fa = force.get(ids[i]!)!;
        const fb = force.get(ids[j]!)!;
        fa.x += (dx / distance) * push;
        fa.y += (dy / distance) * push;
        fb.x -= (dx / distance) * push;
        fb.y -= (dy / distance) * push;
      }
    }

    for (const { source, target } of edges) {
      const a = points.get(source);
      const b = points.get(target);
      if (!a || !b || source === target) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const distance = Math.max(Math.hypot(dx, dy), 1);
      const pull = (distance - NODE_SPACING) / NODE_SPACING;
      force.get(source)!.x += (dx / distance) * pull;
      force.get(source)!.y += (dy / distance) * pull;
      force.get(target)!.x -= (dx / distance) * pull;
      force.get(target)!.y -= (dy / distance) * pull;
    }

    for (const id of free) {
      const point = points.get(id)!;
      const f = force.get(id)!;
      f.x += (centre.x - point.x) * 0.002;
      f.y += (centre.y - point.y) * 0.002;
      const size = Math.hypot(f.x, f.y);
      if (size === 0) continue;
      const move = Math.min(size, 1) * step;
      point.x += (f.x / size) * move;
      point.y += (f.y / size) * move;
    }
  }
}
