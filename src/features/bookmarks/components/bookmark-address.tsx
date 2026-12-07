"use client";

import { ExternalLink, RefreshCw } from "lucide-react";
import { useId, useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { refreshBookmarkAction } from "../actions";

type BookmarkAddressProps = {
  id: string;
  url: string;
  siteName?: string | undefined;
  description?: string | undefined;
};

/** A bookmark's address, with edit and "fetch details again" controls. */
export function BookmarkAddress({ id, url, siteName, description }: BookmarkAddressProps) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(url);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const inputId = useId();

  function refresh(newUrl?: string) {
    startTransition(async () => {
      const result = await refreshBookmarkAction({ id, ...(newUrl ? { url: newUrl } : {}) });
      if (!result.ok) {
        const message = result.error.fieldErrors?.url?.[0] ?? result.error.message;
        if (newUrl) setError(message);
        else toast.error(message);
        return;
      }
      setError(null);
      setEditing(false);
      toast.success(
        result.data.detailsFound
          ? "Page details updated"
          : "Saved, but the page had no details to read",
      );
    });
  }

  return (
    <div className="flex flex-col gap-2">
      {editing ? (
        <Label htmlFor={inputId}>Address</Label>
      ) : (
        <span className="text-sm leading-none font-medium">Address</span>
      )}
      {editing ? (
        <form
          className="flex flex-col gap-2"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            refresh(value);
          }}
        >
          <Input
            id={inputId}
            value={value}
            onChange={(event) => setValue(event.target.value)}
            inputMode="url"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${inputId}-error` : undefined}
            autoFocus
          />
          {error ? (
            <p id={`${inputId}-error`} className="text-xs font-medium text-destructive">
              {error}
            </p>
          ) : null}
          <div className="flex gap-2">
            <Button type="submit" size="sm" disabled={pending}>
              {pending ? "Saving…" : "Save"}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={pending}
              onClick={() => {
                setValue(url);
                setError(null);
                setEditing(false);
              }}
            >
              Cancel
            </Button>
          </div>
        </form>
      ) : (
        <>
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="flex items-center gap-1.5 font-medium break-all text-brand underline-offset-4 hover:underline"
          >
            {url}
            <ExternalLink className="size-3.5 shrink-0" aria-hidden />
            <span className="sr-only">(opens in a new tab)</span>
          </a>
          {siteName || description ? (
            <p className="text-xs text-muted-foreground">
              {siteName ? <span className="font-medium">{siteName}</span> : null}
              {siteName && description ? " · " : null}
              {description}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" variant="outline" onClick={() => setEditing(true)}>
              Edit address
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={pending}
              onClick={() => refresh()}
            >
              <RefreshCw className={pending ? "animate-spin" : undefined} aria-hidden />
              {pending ? "Fetching…" : "Fetch details"}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
