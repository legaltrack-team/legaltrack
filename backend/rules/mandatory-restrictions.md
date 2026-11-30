# 2. Mandatory Restrictions

The following restrictions are mandatory and take precedence over general development recommendations.

## 2.1. Frontend Lock

The `frontend/` directory is strictly forbidden.

You MUST NOT:

- Read or analyze frontend source code.
- Search for files inside `frontend/`.
- Create, modify, move, or delete frontend files.
- Run frontend commands, builds, linters, or tests.
- Modify frontend configuration, styles, components, or dependencies.
- Generate API clients or types inside the frontend directory.
- Perform repository-wide operations that affect the frontend.

Exclude `frontend/` from repository searches and automated operations.

If a backend task requires frontend changes, describe the required changes to the user without implementing them.

Only the user's explicit authorization can temporarily lift this restriction.

## 2.2. Dependency Lock

Dependencies are protected.

You MUST NOT, without explicit user authorization:

- Install new dependencies.
- Remove existing dependencies.
- Update or downgrade dependencies.
- Replace one library with another.
- Modify dependency versions.
- Modify any `package.json`.
- Modify `pnpm-lock.yaml`.
- Modify `pnpm-workspace.yaml`.
- Modify `.npmrc` or package manager configuration.
- Modify dependency overrides or resolutions.
- Install global packages.
- Modify files inside `node_modules/`.
- Run dependency installation or update commands.

Forbidden commands include, but are not limited to:

- `pnpm install`
- `pnpm add`
- `pnpm remove`
- `pnpm update`
- `npm install`
- `npm update`
- `npm audit fix`
- `yarn add`
- `pnpm dlx` for downloading and executing unapproved tools

Always attempt to solve the task using:

1. Existing project utilities.
2. Existing dependencies.
3. NestJS built-in functionality.
4. Node.js built-in functionality.
5. Native TypeScript and JavaScript functionality.

If a dependency change is genuinely necessary:

1. Explain why the task cannot reasonably be completed using existing tools.
2. Specify the proposed package and version.
3. Explain the impact, risks, and alternatives.
4. Request explicit user approval.
5. Wait for approval before making changes.

User authorization for one dependency change does not authorize unrelated dependency changes.

Never modify dependencies silently.

## 2.3. Scope Control

Only change files directly related to the assigned task.

You MUST NOT:

- Perform unsolicited refactoring.
- Rewrite working modules without a technical necessity related to the task.
- Fix unrelated bugs.
- Rename unrelated files, classes, or variables.
- Reorganize the project structure.
- Introduce unrelated architectural changes.
- Reformat entire files or directories unnecessarily.
- Change configuration merely to make tests or builds pass.
- Modify unrelated documentation.
- Add unnecessary abstractions or design patterns.

Keep the diff as small as reasonably possible.

If an unrelated problem is discovered, report it separately.

Do not implement additional improvements without user approval.

## 2.4. Protected Files and Configuration

Do not modify the following without explicit authorization:

- Root workspace configuration.
- Dependency manifests and lockfiles.
- Docker and Docker Compose configuration.
- CI/CD pipelines.
- Husky and Git hooks.
- Linter and formatter configuration.
- TypeScript compiler configuration.
- Environment files and deployment configuration.
- Authentication infrastructure shared across the application.
- Global application configuration.
- Architecture Decision Records.

Reading relevant non-frontend configuration is allowed.

If a protected configuration change is required, explain the reason and request permission.
