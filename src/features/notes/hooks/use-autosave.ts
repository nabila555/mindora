"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { fail, type ActionResult } from "@/lib/action-result";

export type SaveStatus = "saved" | "pending" | "saving" | "error";

const OFFLINE_MESSAGE = "Couldn't reach the server. Check your connection and try again.";

type AutosaveOptions<T> = {
  /** Persists a value. Must return an ActionResult rather than throw for expected failures. */
  save: (value: T) => Promise<ActionResult<unknown>>;
  /** Quiet time after the last change before saving, in ms. */
  delay?: number;
};

/**
 * Debounced, ordered autosave. Only one save runs at a time; changes made while
 * a save is in flight are saved right after it. Failed changes are kept and
 * retried on the next change or `flush()`. Leaving the page with unsaved
 * changes asks for confirmation, and unmounting saves what is left.
 */
export function useAutosave<T>({ save, delay = 800 }: AutosaveOptions<T>) {
  const [status, setStatus] = useState<SaveStatus>("saved");
  const [error, setError] = useState<string | null>(null);

  const saveRef = useRef(save);
  const pendingRef = useRef<{ value: T } | null>(null);
  const inFlightRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const flushRef = useRef<() => Promise<void>>(async () => {});

  useEffect(() => {
    saveRef.current = save;
  }, [save]);

  const flush = useCallback(async () => {
    clearTimeout(timerRef.current);
    if (inFlightRef.current || !pendingRef.current) return;

    const { value } = pendingRef.current;
    pendingRef.current = null;
    inFlightRef.current = true;
    setStatus("saving");

    let result: ActionResult<unknown>;
    try {
      result = await saveRef.current(value);
    } catch {
      result = fail("INTERNAL", OFFLINE_MESSAGE);
    }
    inFlightRef.current = false;

    if (!result.ok) {
      // Keep the failed value unless newer changes have replaced it.
      pendingRef.current ??= { value };
      setError(result.error.message);
      setStatus("error");
      return;
    }

    setError(null);
    if (pendingRef.current) {
      await flushRef.current();
    } else {
      setStatus("saved");
    }
  }, []);

  useEffect(() => {
    flushRef.current = flush;
  }, [flush]);

  /** Records a change and schedules a save. */
  const queue = useCallback(
    (value: T) => {
      pendingRef.current = { value };
      if (!inFlightRef.current) setStatus("pending");
      clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => void flushRef.current(), delay);
    },
    [delay],
  );

  useEffect(() => {
    function warnIfUnsaved(event: BeforeUnloadEvent) {
      if (pendingRef.current || inFlightRef.current) event.preventDefault();
    }
    window.addEventListener("beforeunload", warnIfUnsaved);
    return () => {
      window.removeEventListener("beforeunload", warnIfUnsaved);
      clearTimeout(timerRef.current);
      // Navigating within the app: save whatever is still waiting.
      const pending = pendingRef.current;
      if (pending) void saveRef.current(pending.value).catch(() => undefined);
    };
  }, []);

  return { status, error, queue, flush };
}
