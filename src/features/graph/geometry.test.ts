import { describe, expect, it } from "vitest";

import { borderPoint, centerOf } from "./geometry";

const rect = { x: 0, y: 0, width: 200, height: 40 };

describe("borderPoint", () => {
  it("leaves through the side facing the other point", () => {
    expect(borderPoint(rect, { x: 1000, y: 20 })).toEqual({ x: 200, y: 20 });
    expect(borderPoint(rect, { x: -1000, y: 20 })).toEqual({ x: 0, y: 20 });
    expect(borderPoint(rect, { x: 100, y: 500 })).toEqual({ x: 100, y: 40 });
    expect(borderPoint(rect, { x: 100, y: -500 })).toEqual({ x: 100, y: 0 });
  });

  it("follows the line through the centre on a diagonal", () => {
    const point = borderPoint(rect, { x: 300, y: 220 });
    expect(point.y).toBe(40);
    expect(point.x).toBeCloseTo(120);
  });

  it("returns the centre when both points coincide", () => {
    expect(borderPoint(rect, centerOf(rect))).toEqual({ x: 100, y: 20 });
  });
});
