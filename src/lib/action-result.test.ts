import { describe, expect, it } from "vitest";
import { z } from "zod";

import { fail, formFields, ok, validationFailure } from "./action-result";

describe("action results", () => {
  it("builds success and failure values", () => {
    expect(ok()).toEqual({ ok: true, data: undefined });
    expect(ok({ id: 1 })).toEqual({ ok: true, data: { id: 1 } });
    expect(fail("NOT_FOUND", "Missing")).toEqual({
      ok: false,
      error: { code: "NOT_FOUND", message: "Missing" },
    });
  });

  it("turns Zod errors into field errors", () => {
    const schema = z.object({ name: z.string().min(1, "Required") });
    const parsed = schema.safeParse({ name: "" });
    if (parsed.success) throw new Error("expected failure");
    expect(validationFailure(parsed.error)).toEqual({
      ok: false,
      error: {
        code: "VALIDATION",
        message: "Please check the highlighted fields.",
        fieldErrors: { name: ["Required"] },
      },
    });
  });

  it("reads only string form fields", () => {
    const data = new FormData();
    data.set("title", "Hello");
    data.set("file", new Blob(["x"]), "x.txt");
    expect(formFields(data, ["title", "file", "missing"])).toEqual({
      title: "Hello",
      file: undefined,
      missing: undefined,
    });
  });
});
