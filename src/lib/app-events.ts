"use client";

import { useEffect, useRef } from "react";

/**
 * Commands that can be triggered from anywhere in the app shell (the palette,
 * keyboard shortcuts, header buttons) without threading state through layouts.
 */
export type AppEvent = "open-palette" | "open-capture" | "open-shortcuts";

const PREFIX = "mindora:";

export function emitAppEvent(event: AppEvent): void {
  window.dispatchEvent(new Event(`${PREFIX}${event}`));
}

/** Runs `handler` whenever `event` is emitted. The handler may change between renders. */
export function useAppEvent(event: AppEvent, handler: () => void): void {
  const latest = useRef(handler);
  useEffect(() => {
    latest.current = handler;
  });
  useEffect(() => {
    const listener = () => latest.current();
    window.addEventListener(`${PREFIX}${event}`, listener);
    return () => window.removeEventListener(`${PREFIX}${event}`, listener);
  }, [event]);
}
