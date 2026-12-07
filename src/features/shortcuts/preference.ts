"use client";

import { useCallback, useSyncExternalStore } from "react";

/**
 * Whether single-key shortcuts are on. A per-device display preference, like
 * the theme, so it lives in localStorage; no user data is kept here.
 */
export const SHORTCUTS_STORAGE_KEY = "mindora:single-key-shortcuts";
const LOCAL_EVENT = "mindora:shortcuts-change";

function subscribe(onChange: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === SHORTCUTS_STORAGE_KEY) onChange();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(LOCAL_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(LOCAL_EVENT, onChange);
  };
}

function read(): boolean {
  try {
    return window.localStorage.getItem(SHORTCUTS_STORAGE_KEY) !== "off";
  } catch {
    return true;
  }
}

export function useSingleKeyShortcuts(): [enabled: boolean, setEnabled: (on: boolean) => void] {
  const enabled = useSyncExternalStore(subscribe, read, () => true);
  const setEnabled = useCallback((on: boolean) => {
    try {
      if (on) window.localStorage.removeItem(SHORTCUTS_STORAGE_KEY);
      else window.localStorage.setItem(SHORTCUTS_STORAGE_KEY, "off");
    } catch {
      // Storage can be unavailable (private mode); the setting then lasts for this page only.
    }
    window.dispatchEvent(new Event(LOCAL_EVENT));
  }, []);
  return [enabled, setEnabled];
}
