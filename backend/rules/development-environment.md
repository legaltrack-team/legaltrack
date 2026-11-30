# 4. Development Environment

Use:

- Node.js 22.18+ within the 22.x release line.
- pnpm 9.12.0.
- NestJS.
- TypeScript.
- PostgreSQL.
- Prisma ORM.
- Jest.
- Oxlint.
- Prettier.

Use the versions already configured in the repository.

Do not upgrade tools or frameworks.

Available backend commands:

- `pnpm --filter backend start:dev`
- `pnpm --filter backend build`
- `pnpm --filter backend lint`
- `pnpm --filter backend format`
- `pnpm --filter backend test`
- `pnpm --filter backend test:cov`
- `pnpm --filter backend test:e2e`

Verify that a script exists before executing it.

Prefer targeted commands over workspace-wide commands.

Do not use:

- `pnpm -r build`
- `pnpm -r lint`
- `pnpm -r test`
- Other recursive commands that may affect frontend packages.

Dependency installation is a manual setup operation performed by the user unless explicitly authorized.

Follow `backend/README.md` for local infrastructure, migrations, and seeding.

Do not overwrite existing environment files.

Do not start, stop, rebuild, or remove infrastructure without authorization.
