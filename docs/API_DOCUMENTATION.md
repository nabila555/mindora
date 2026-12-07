# API Documentation

Second Brain has no public REST API. The application talks to its backend through:

1. **Server Actions** for all mutations (create, update, delete).
2. **Server Components** reading data directly through the Supabase server client.
3. **Route Handlers** only where an HTTP endpoint is unavoidable.

This document describes those internal contracts. It is updated as each phase adds them.

## Conventions

### Server action result type

Server actions never throw for expected failures. They return:

```ts
type ActionResult<T> =
  | { ok: true; data: T }
  | {
      ok: false;
      error: { code: ActionErrorCode; message: string; fieldErrors?: Record<string, string[]> };
    };

type ActionErrorCode = "UNAUTHENTICATED" | "VALIDATION" | "NOT_FOUND" | "CONFLICT" | "INTERNAL";
```

### Every server action

1. Resolves the current user from the session; returns `UNAUTHENTICATED` if there is none.
2. Parses its input with the feature's Zod schema; returns `VALIDATION` with field errors.
3. Calls the feature service. RLS guarantees the user can only touch their own rows.
4. Revalidates affected paths or cache tags.

## Current endpoints

_None yet._ Phases 0 and 1 add no server actions or route handlers. The only client-side
persistence is UI preference: the theme (`localStorage`) and the sidebar state (a cookie).
No user content is stored outside the database.

## Planned

| Phase | Surface                            | Purpose                           |
| ----- | ---------------------------------- | --------------------------------- |
| 2     | `GET /auth/callback`               | Exchange the Supabase auth code   |
| 2     | Auth actions                       | Sign up, log in, log out, reset   |
| 2     | Profile actions                    | Update profile                    |
| 3     | Notes, tags, collections actions   | CRUD and autosave                 |
| 3     | `POST /api/bookmarks/metadata`     | Fetch title/description for a URL |
| 4     | Link and graph-position actions    | Connect, disconnect, save layout  |
| 5     | Search, journal, lifecycle actions | Search, archive, trash, restore   |
