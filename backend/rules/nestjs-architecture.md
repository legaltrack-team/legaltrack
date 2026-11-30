# 6. NestJS Architecture

Follow the existing NestJS modular architecture.

## Controllers

Controllers should:

- Handle HTTP requests and responses.
- Receive validated DTOs.
- Apply authentication and authorization mechanisms.
- Delegate business logic to the appropriate services.
- Preserve established API conventions.

Controllers should not contain complex business logic or direct database operations.

## Services and Application Layer

Services and application use cases should:

- Implement application behavior.
- Coordinate business operations.
- Enforce relevant business rules.
- Use existing domain and persistence abstractions.
- Handle expected failure scenarios.
- Respect transaction boundaries.

Avoid turning services into oversized classes with unrelated responsibilities.

## Domain Layer

Where a domain layer already exists:

- Keep domain logic independent of HTTP transport.
- Keep business invariants explicit.
- Avoid coupling domain entities to NestJS infrastructure.
- Keep domain behavior testable.

Do not introduce DDD, CQRS, repositories, or additional layers solely for architectural purity.

Follow the architecture already used by the affected module.

## Modules and Dependency Injection

- Respect NestJS module boundaries.
- Use existing dependency injection conventions.
- Export only required providers.
- Avoid unnecessary global modules.
- Avoid circular dependencies.
- Do not use `forwardRef()` as a default solution to architectural problems.
- Do not instantiate injectable services manually.
