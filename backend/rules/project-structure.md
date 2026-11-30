# 3. Project Structure

The project is a pnpm monorepo.

Backend-related directories:

- `backend/src/modules/` — NestJS domain modules.
- `backend/src/common/` — shared backend code.
- `backend/prisma/` — Prisma schema, migrations, and seed data.
- `backend/test/` — backend API integration tests.
- `e2e/` — standalone Playwright API access matrix.
- `docs/adr/` — Architecture Decision Records.
- `docs/design/` — design prototypes and relevant specifications.

The `frontend/` directory is outside the agent's scope.

Read relevant backend modules, documentation, and ADRs before introducing architectural changes.

Existing project conventions take precedence over generic architectural preferences.

Do not invent a new project structure when an appropriate structure already exists.
