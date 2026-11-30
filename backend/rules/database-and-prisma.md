# 8. Database and Prisma

Treat database structure and persistent data as critical infrastructure.

## Query Design

- Use existing Prisma access patterns.
- Respect existing repository abstractions where applicable.
- Select only required fields when appropriate.
- Avoid N+1 queries.
- Avoid unnecessary database requests.
- Apply filtering and pagination at the database level.
- Use deterministic ordering for paginated results.
- Use indexes appropriate for actual query patterns.
- Avoid unbounded queries for potentially large datasets.

Prefer Prisma queries over raw SQL.

When raw SQL is necessary, use safe parameterization.

Never concatenate untrusted input into SQL queries.

## Transactions

Use transactions when multiple operations must succeed or fail together.

- Keep transactions short.
- Avoid unrelated external network calls inside transactions.
- Consider concurrent requests and race conditions.
- Do not rely on application-level checks alone when database constraints are necessary.
- Preserve data consistency during failures.

## Schema Changes

Modify `backend/prisma/schema.prisma` only when required by the assigned task.

Prefer backward-compatible and non-destructive schema changes.

Do not:

- Modify unrelated models.
- Rename existing fields unnecessarily.
- Remove columns, tables, or constraints without authorization.
- Introduce breaking schema changes silently.
- Edit migrations that may already have been applied.
- Generate unrelated migrations.

If a migration is required:

- Explain its purpose.
- Review the generated SQL.
- Consider existing data.
- Consider deployment compatibility.
- Describe potential data loss or operational risks.

Creating a migration file and applying a migration are separate operations.

Do not apply migrations to a database without explicit authorization.

## Destructive Operations

The following operations are forbidden without explicit authorization:

- `prisma migrate reset`
- `prisma db push`
- `prisma migrate deploy`
- Running migration commands that apply changes to a database.
- Dropping or truncating tables.
- Deleting production or shared development data.
- Running seeds against an existing database.
- Executing destructive SQL.
- Removing Docker volumes.

Never use database resets as a shortcut for fixing implementation or test problems.

Disposable test databases managed by the existing test infrastructure are exempt from normal database mutation restrictions.
