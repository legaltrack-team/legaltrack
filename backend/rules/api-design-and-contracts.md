# 9. API Design and Contracts

Follow existing API conventions.

- Use appropriate HTTP methods.
- Use consistent route naming.
- Return appropriate HTTP status codes.
- Use existing response formats.
- Validate incoming request bodies, query parameters, and path parameters.
- Follow existing DTO transformation and serialization patterns.
- Preserve existing error response formats.
- Keep Swagger/OpenAPI definitions synchronized where the project uses them.

Do not expose internal database entities directly if the project uses response DTOs or serializers.

Avoid accidental exposure of private fields.

For existing endpoints, preserve:

- Request structure.
- Response structure.
- Field names.
- HTTP methods.
- Status codes.
- Authorization behavior.
- Pagination conventions.
- Error formats.

Do not introduce breaking API changes without explicit authorization.

If a breaking change is part of the requested task, explain its impact before implementation.
