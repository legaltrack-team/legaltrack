# 11. Error Handling and Logging

Use existing exception classes, filters, and logging infrastructure.

- Return meaningful errors.
- Preserve established error contracts.
- Distinguish expected business failures from unexpected infrastructure failures.
- Handle errors at the appropriate architectural layer.
- Preserve the original error cause where useful and supported.
- Include useful operational context in logs.

Avoid:

- Swallowing errors.
- Catching errors only to rethrow them without additional value.
- Returning successful responses after failed operations.
- Exposing internal implementation details.
- Using `console.log()` instead of established logging infrastructure.
- Logging the same error repeatedly across multiple layers.

Do not introduce a new logging library.
