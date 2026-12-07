"use client";

import { useEffect } from "react";

import { recordViewAction } from "../actions";

/** Adds the note to "Recently viewed" once it has been shown. Renders nothing. */
export function RecordView({ noteId }: { noteId: string }) {
  useEffect(() => {
    // Best effort: a failed view record isn't worth interrupting the user for.
    void recordViewAction(noteId);
  }, [noteId]);
  return null;
}
