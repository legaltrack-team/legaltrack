# 7. TypeScript and Coding Style

Use two-space indentation and LF line endings.

Follow established NestJS filenames:

- `cases.controller.ts`
- `cases.service.ts`
- `cases.module.ts`
- `cases.repository.ts`
- `create-case.dto.ts`
- `cases.service.spec.ts`

Use:

- PascalCase for classes, interfaces, and types.
- camelCase for variables, functions, and methods.
- Descriptive names that reflect business meaning.
- Explicit types for public contracts where appropriate.
- Existing project naming conventions.

Prefer:

- Strong typing.
- Small, focused functions.
- Early returns.
- Explicit error handling.
- Simple, readable implementations.
- Existing shared utilities.

Avoid:

- Unnecessary `any`.
- Unsafe type assertions.
- Non-null assertions without justification.
- `@ts-ignore` and `@ts-nocheck`.
- Magic numbers.
- Deeply nested conditional logic.
- Empty catch blocks.
- Unnecessary inheritance.
- Premature abstractions.
- Excessive comments explaining obvious code.
- Duplicated business logic.
- Overengineering.

Do not disable TypeScript, ESLint, Oxlint, or other checks to hide implementation problems.

Use comments to explain non-obvious decisions and business constraints, not obvious syntax.

Do not use caveman language inside source code, comments, API messages, or technical documentation.
