# Requirements

## Functional requirements

| ID    | Requirement                                                                  | Phase |
| ----- | ---------------------------------------------------------------------------- | ----- |
| FR-01 | Users can sign up, log in and log out with email + password (Supabase Auth). | 2     |
| FR-02 | Unauthenticated users cannot access application routes.                      | 2     |
| FR-03 | Users can view and edit their profile (display name, avatar, timezone).      | 2     |
| FR-04 | Users can create, view, edit and delete notes.                               | 3     |
| FR-05 | Notes support rich text (headings, lists, links, code, quotes, tasks).       | 3     |
| FR-06 | Note edits autosave with a visible save state.                               | 3     |
| FR-07 | Users can create tags and attach many tags to a note.                        | 3     |
| FR-08 | Users can create collections and place a note in a collection.               | 3     |
| FR-09 | Users can save bookmarks (URL, title, description).                          | 3     |
| FR-10 | Users can quick-capture an idea from anywhere in the app.                    | 3     |
| FR-11 | Users can see notes as nodes in an interactive graph (drag, zoom, pan).      | 4     |
| FR-12 | Users can connect and disconnect notes; links persist.                       | 4     |
| FR-13 | Clicking a graph node opens the note.                                        | 4     |
| FR-14 | Users can search all their content by full text.                             | 5     |
| FR-15 | Users can filter content by tag.                                             | 5     |
| FR-16 | Users can keep one journal entry per day.                                    | 5     |
| FR-17 | Users can archive and unarchive items.                                       | 5     |
| FR-18 | Deleted items go to trash; users can restore or permanently delete them.     | 5     |
| FR-19 | Users can see recently viewed items.                                         | 5     |
| FR-20 | Common actions have keyboard shortcuts and a command palette.                | 5     |
| FR-21 | Light and dark themes, with system preference as default.                    | 1     |

## Non-functional requirements

| ID     | Requirement                                                                                                        |
| ------ | ------------------------------------------------------------------------------------------------------------------ |
| NFR-01 | **Security:** RLS on every table; users access only their own rows. No secrets in the client or repo.              |
| NFR-02 | **Validation:** all user input validated with Zod on the server, regardless of client validation.                  |
| NFR-03 | **Accessibility:** WCAG 2.2 AA target — keyboard navigable, visible focus, labelled controls, sufficient contrast. |
| NFR-04 | **Responsive:** usable from 360px mobile to wide desktop.                                                          |
| NFR-05 | **Performance:** server-rendered by default; client JS only where interaction requires it.                         |
| NFR-06 | **Type safety:** TypeScript strict mode; no `any`.                                                                 |
| NFR-07 | **Quality gates:** lint, typecheck, tests and build must pass in CI before merge.                                  |
| NFR-08 | **Resilience:** every data view has loading, empty and error states.                                               |

## Out of scope (for now)

Real-time collaboration, sharing notes publicly, file attachments/uploads,
AI features, offline mode, native mobile apps, OAuth providers (may be added later).
