# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses
[Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added — Phase 0: planning and repository setup

- Next.js 16 App Router project with a `src/` layout and TypeScript strict mode
  (plus `noUncheckedIndexedAccess`, `noImplicitOverride`).
- Tailwind CSS 4 and shadcn/ui (Radix base, Nova preset) with lucide-react icons.
- ESLint (Next.js core web vitals + TypeScript, `no-explicit-any` as an error) and Prettier
  with Tailwind class sorting.
- Vitest + React Testing Library with unit tests for environment validation and the home
  page; Playwright configuration and a home-page smoke test.
- Zod-validated public environment module (`src/lib/env.ts`) and `.env.example`.
- Placeholder home page with the product name and tagline.
- Project documentation: README, CLAUDE.md, CONTRIBUTING, SECURITY, LICENSE (MIT) and
  `docs/` (overview, requirements, architecture, database schema, development plan, API,
  testing).
- GitHub Actions CI (lint, typecheck, format check, tests, build), issue templates and a
  pull request template.
