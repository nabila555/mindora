import { describe, expect, it } from "vitest";

import { layoutGraph, NODE_SPACING } from "./layout";

const ids = (count: number) => Array.from({ length: count }, (_, index) => `n${index}`);
const distance = (a: { x: number; y: number }, b: { x: number; y: number }) =>
  Math.hypot(a.x - b.x, a.y - b.y);

describe("layoutGraph", () => {
  it("places every note", () => {
    const result = layoutGraph({ ids: ids(20), edges: [], fixed: new Map() });
    expect(result.size).toBe(20);
    for (const point of result.values()) {
      expect(Number.isFinite(point.x) && Number.isFinite(point.y)).toBe(true);
    }
  });

  it("never moves saved positions", () => {
    const fixed = new Map([
      ["n0", { x: 10.5, y: -20 }],
      ["n1", { x: 500, y: 500 }],
    ]);
    const result = layoutGraph({
      ids: ids(5),
      edges: [{ source: "n0", target: "n2" }],
      fixed,
    });
    expect(result.get("n0")).toEqual({ x: 10.5, y: -20 });
    expect(result.get("n1")).toEqual({ x: 500, y: 500 });
  });

  it("is deterministic", () => {
    const input = {
      ids: ids(30),
      edges: [
        { source: "n1", target: "n2" },
        { source: "n2", target: "n3" },
      ],
      fixed: new Map([["n0", { x: 0, y: 0 }]]),
    };
    expect([...layoutGraph(input)]).toEqual([...layoutGraph(input)]);
  });

  it("keeps notes apart and linked notes close", () => {
    const edges = [{ source: "n0", target: "n1" }];
    const result = layoutGraph({ ids: ids(12), edges, fixed: new Map() });
    const points = [...result.values()];
    for (let i = 0; i < points.length; i++) {
      for (let j = i + 1; j < points.length; j++) {
        expect(distance(points[i]!, points[j]!)).toBeGreaterThan(NODE_SPACING * 0.5);
      }
    }
    expect(distance(result.get("n0")!, result.get("n1")!)).toBeLessThan(NODE_SPACING * 2);
  });

  it("puts a new note next to its placed neighbour", () => {
    const result = layoutGraph({
      ids: ["a", "b"],
      edges: [{ source: "a", target: "b" }],
      fixed: new Map([["a", { x: 1000, y: 1000 }]]),
    });
    expect(distance(result.get("a")!, result.get("b")!)).toBeLessThan(NODE_SPACING * 2);
  });

  it("copes with self-links, unknown ids and an empty graph", () => {
    expect(layoutGraph({ ids: [], edges: [], fixed: new Map() }).size).toBe(0);
    const result = layoutGraph({
      ids: ["a"],
      edges: [
        { source: "a", target: "a" },
        { source: "a", target: "ghost" },
      ],
      fixed: new Map(),
    });
    expect(result.size).toBe(1);
  });

  it("lays out a large graph quickly", () => {
    const many = ids(500);
    const edges = many.slice(1).map((id, index) => ({ source: many[index]!, target: id }));
    const started = performance.now();
    const result = layoutGraph({ ids: many, edges, fixed: new Map() });
    expect(result.size).toBe(500);
    expect(performance.now() - started).toBeLessThan(2000);
  });
});
