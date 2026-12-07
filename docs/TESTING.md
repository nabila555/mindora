# Testing

## Tooling

| Layer       | Tool                                    | Location                               |
| ----------- | --------------------------------------- | -------------------------------------- |
| Unit        | Vitest + React Testing Library + jsdom  | `src/**/*.test.ts(x)` or `tests/unit/` |
| Integration | Vitest (against a Supabase instance)    | `tests/integration/`                   |
| End-to-end  | Playwright (Chromium desktop + Pixel 7) | `tests/e2e/`                           |

## Commands

```bash
npm test               # run unit + integration tests once
npm run test:watch     # watch mode
npm run test:e2e       # Playwright (builds and starts the app automatically)
npm run check          # lint + typecheck + format check + tests + build
```

Before the first E2E run, install the browsers once:

```bash
npx playwright install --with-deps chromium
```

Set `PLAYWRIGHT_BASE_URL` to run E2E tests against an already-running or deployed app.

## Conventions

- Test behaviour through accessible queries (`getByRole`, `getByLabelText`), not class names.
- Async Server Components cannot be rendered by Vitest; cover them with E2E tests.
- Business logic in `service.ts` and Zod schemas gets unit tests.
- RLS policies get integration tests that prove user A cannot read or write user B's rows.
- Never commit real credentials in fixtures.

## Current coverage

### Unit (Vitest)

| Suite                                           | What it checks                                                     |
| ----------------------------------------------- | ------------------------------------------------------------------ |
| `src/lib/env.test.ts`                           | Environment validation: valid, defaults, readable errors           |
| `src/lib/theme.test.ts`                         | Preference parsing, resolution, applying, and the pre-paint script |
| `src/config/navigation.test.ts`                 | Unique routes, active-route matching, lookups                      |
| `src/components/theme/theme-provider.test.tsx`  | System default, persistence, `<html>` class, settings picker       |
| `src/components/shared/confirm-dialog.test.tsx` | Confirm, cancel, pending state, error keeps the dialog open        |
| `src/components/shared/states.test.tsx`         | Empty, error and upcoming-section states                           |
| `src/app/(marketing)/page.test.tsx`             | Landing heading, tagline and link into the app                     |

Shared test helpers live in `tests/utils/`: `renderWithProviders` and a `matchMedia` stub
(`mediaState.prefersDark` simulates the OS theme).

### End-to-end (Playwright, desktop Chromium + Pixel 7)

| Suite                         | What it checks                                                                            |
| ----------------------------- | ----------------------------------------------------------------------------------------- |
| `tests/e2e/home.spec.ts`      | Landing → dashboard; 404 page with a way back                                             |
| `tests/e2e/app-shell.spec.ts` | Sidebar navigation and `aria-current`; `Ctrl+B` collapse persists (desktop); mobile sheet |
| `tests/e2e/theme.spec.ts`     | Follows the OS; header menu and settings switch themes; dark applied before hydration     |

Desktop-only and mobile-only tests are skipped on the other project on purpose.

## CI

`.github/workflows/ci.yml` runs on every push and pull request to `main`:

1. **quality:** install → lint → typecheck → format check → unit tests → production build
2. **e2e** (after quality passes): install Chromium → Playwright against a production
   build. The HTML report is uploaded as an artifact if the job fails.
