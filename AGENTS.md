# AGENTS.md

## Agent skills

### Issue tracker

Issues are tracked as local markdown files under `.scratch/<feature>/`. See `docs/agents/issue-tracker.md`.

### Triage labels

Default vocabulary: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.

## Project layout

- `backend/`: NestJS API (see `backend/AGENTS.md`). `src/inventory/` has one module per concept (`products/`, `purchases/`, `stock-exits/`, `customers/`, `sales/`); the rules they share (ownership, On Hand, the Purchase lock) live in `src/inventory/core/`, which imports none of them. Tests run module operations against a real Postgres test database; see `src/testing/test-app.ts`.
- `frontend/`: React (Vite) app; the dev server proxies `/api` to the backend. `src/` mirrors the backend: a folder per feature (`auth/`, `accounts/`, `catalog/`, `inventory/{products,purchases,stock-exits,customers,sales}/`), each with its own `api.ts` for its types and calls; `shared/` holds the fetch helper (`http.ts`) and formatting.
- Node version is pinned in `.nvmrc`; run `nvm use` first. npm installs use the public registry (`.npmrc`).

## Commits

Use Conventional Commits: `prefix: message`, e.g. `feat: add Product Type list`, `fix: ...`, `chore: ...`, `test: ...`, `docs: ...`, `refactor: ...`. Do not add `Co-Authored-By` trailers or other AI attribution.
