# 13. Testing

Backend Jest unit tests use `*.spec.ts`.

Backend integration tests use `*.e2e-spec.ts`.

Relevant API access tests may reside in `e2e/`.

Use existing test infrastructure and conventions.

## Unit Tests

Cover:

- New business logic.
- Successful execution paths.
- Validation failures.
- Expected errors.
- Boundary conditions.
- Relevant authorization behavior.
- Important regression scenarios.

Target at least 80% coverage for application and domain layers.

Do not artificially inflate coverage by testing implementation details with no behavioral value.

## Integration Tests

For new or modified endpoints, test relevant scenarios:

- Successful requests.
- Invalid input.
- Unauthenticated access (`401`).
- Forbidden access (`403`).
- Missing resources (`404`).
- Conflicts (`409`), where applicable.
- Resource ownership and access restrictions.
- Database persistence.
- Transaction rollback where applicable.

Use PostgreSQL Testcontainers through the existing test setup.

Do not run tests against production or unknown shared databases.

## Test Integrity

Never:

- Delete failing tests to make the suite pass.
- Skip tests without authorization.
- Weaken assertions to hide regressions.
- Mock away the behavior being tested.
- Change expected results merely to match incorrect implementation.
- Disable coverage requirements.
- Fabricate test results.

Only update existing test expectations when the requested behavior legitimately changes.

If a test fails due to an unrelated existing problem, report it separately.
