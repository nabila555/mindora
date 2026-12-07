import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { fail, ok, type ActionResult } from "@/lib/action-result";

import { useAutosave } from "./use-autosave";

type Deferred = { resolve: (result: ActionResult<unknown>) => void };

function controllableSave() {
  const calls: { value: string; deferred: Deferred }[] = [];
  const save = vi.fn(
    (value: string) =>
      new Promise<ActionResult<unknown>>((resolve) => {
        calls.push({ value, deferred: { resolve } });
      }),
  );
  return { save, calls };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("useAutosave", () => {
  it("debounces changes and saves only the latest value", async () => {
    const { save, calls } = controllableSave();
    const { result } = renderHook(() => useAutosave({ save, delay: 500 }));

    act(() => {
      result.current.queue("a");
      result.current.queue("ab");
      result.current.queue("abc");
    });
    expect(result.current.status).toBe("pending");
    expect(save).not.toHaveBeenCalled();

    await act(async () => vi.advanceTimersByTime(500));
    expect(save).toHaveBeenCalledTimes(1);
    expect(calls[0]?.value).toBe("abc");
    expect(result.current.status).toBe("saving");

    await act(async () => calls[0]?.deferred.resolve(ok()));
    expect(result.current.status).toBe("saved");
  });

  it("never runs two saves at once and saves later edits afterwards", async () => {
    const { save, calls } = controllableSave();
    const { result } = renderHook(() => useAutosave({ save, delay: 100 }));

    act(() => result.current.queue("first"));
    await act(async () => vi.advanceTimersByTime(100));
    act(() => result.current.queue("second"));
    await act(async () => vi.advanceTimersByTime(100));
    expect(save).toHaveBeenCalledTimes(1);
    expect(result.current.status).toBe("saving");

    await act(async () => calls[0]?.deferred.resolve(ok()));
    expect(save).toHaveBeenCalledTimes(2);
    expect(calls[1]?.value).toBe("second");

    await act(async () => calls[1]?.deferred.resolve(ok()));
    expect(result.current.status).toBe("saved");
  });

  it("keeps failed changes and retries them on flush", async () => {
    const { save, calls } = controllableSave();
    const { result } = renderHook(() => useAutosave({ save, delay: 100 }));

    act(() => result.current.queue("draft"));
    await act(async () => vi.advanceTimersByTime(100));
    await act(async () => calls[0]?.deferred.resolve(fail("INTERNAL", "Server unavailable")));
    expect(result.current.status).toBe("error");
    expect(result.current.error).toBe("Server unavailable");

    await act(async () => {
      void result.current.flush();
    });
    expect(calls[1]?.value).toBe("draft");
    await act(async () => calls[1]?.deferred.resolve(ok()));
    expect(result.current.status).toBe("saved");
    expect(result.current.error).toBeNull();
  });

  it("treats a thrown save as a connection problem", async () => {
    const save = vi.fn().mockRejectedValue(new TypeError("fetch failed"));
    const { result } = renderHook(() => useAutosave<string>({ save, delay: 100 }));

    act(() => result.current.queue("x"));
    await act(async () => vi.advanceTimersByTime(100));
    expect(result.current.status).toBe("error");
    expect(result.current.error).toMatch(/Couldn't reach the server/);
  });

  it("saves pending changes when unmounted", () => {
    const { save, calls } = controllableSave();
    const { result, unmount } = renderHook(() => useAutosave({ save, delay: 1000 }));

    act(() => result.current.queue("unsaved"));
    unmount();
    expect(calls.map((call) => call.value)).toEqual(["unsaved"]);
  });

  it("asks before leaving the page with unsaved changes", () => {
    const { save } = controllableSave();
    const { result } = renderHook(() => useAutosave({ save, delay: 1000 }));

    const clean = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(clean);
    expect(clean.defaultPrevented).toBe(false);

    act(() => result.current.queue("unsaved"));
    const dirty = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(dirty);
    expect(dirty.defaultPrevented).toBe(true);
  });
});
