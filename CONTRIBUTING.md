# Contributing to Second Brain

Thanks for your interest in improving Second Brain.

## Getting set up

1. Fork and clone the repository.
2. Use Node.js 24.15+ (`nvm use` reads `.nvmrc`).
3. `npm install`
4. `cp .env.example .env.local` and fill in the values.
5. `npm run dev`

## Workflow

1. Create a branch from `main`: `feat/short-description`, `fix/short-description`, etc.
2. Make focused changes. Keep pull requests small and about one thing.
3. Add or update tests for behaviour you change.
4. Run `npm run check` — lint, typecheck, format check, tests and build must all pass.
5. Update documentation (`README.md`, `CHANGELOG.md`, `docs/`) when behaviour changes.
6. Open a pull request using the template.

## Commit messages

Use [Conventional Commits](https://www.conventionalcommits.org/):

| Prefix      | Use for                                     |
| ----------- | ------------------------------------------- |
| `feat:`     | A new feature                               |
| `fix:`      | A bug fix                                   |
| `docs:`     | Documentation only                          |
| `refactor:` | Code change that is neither fix nor feature |
| `test:`     | Adding or fixing tests                      |
| `chore:`    | Tooling, dependencies, configuration        |

## Code standards

- TypeScript strict, no `any`.
- Small, reusable components; business logic stays out of UI components.
- Validate all input with Zod on the server.
- Every data view handles loading, empty and error states.
- Accessible by default: semantic elements, labels, keyboard support, visible focus.
- Never commit secrets or `.env` files.

See [CLAUDE.md](CLAUDE.md) and [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for details.

## Reporting bugs and requesting features

Use the GitHub issue templates. For security issues, follow [SECURITY.md](SECURITY.md)
instead of opening a public issue.
