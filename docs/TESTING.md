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

| Suite                    | What it checks                                           |
| ------------------------ | -------------------------------------------------------- |
| `src/lib/env.test.ts`    | Environment validation: valid, defaults, readable errors |
| `src/app/page.test.tsx`  | Placeholder home renders the heading and tagline         |
| `tests/e2e/home.spec.ts` | Home page title, heading and tagline in a real browser   |

## CI

`.github/workflows/ci.yml` runs on every push and pull request to `main`: install → lint →
typecheck → format check → unit tests → production build. E2E tests join CI once there are
user flows to cover (Phase 2 onwards).
