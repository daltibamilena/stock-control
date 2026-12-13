# Stock Control

Private inventory for Resellers. See `GLOSSARY.md` for the vocabulary and `.scratch/inventory-v1/` for the spec and tickets.

## Develop

Needs Node from `.nvmrc` (`nvm use`) and Docker.

```bash
docker compose up -d                      # Postgres on 127.0.0.1:5433 (dev + test databases)
cd backend && cp .env.example .env        # then fill in ADMIN_* for your first Admin
npm install && npm run build
npm run db:migrate
npm run create-first-admin                # once; does nothing if an Admin exists
npm run start:dev                         # API on :3000, under /api
```

```bash
cd frontend && npm install && npm run dev # http://localhost:5173, proxies /api to :3000
```

Tests (backend, against the test database): `cd backend && npm test`.
