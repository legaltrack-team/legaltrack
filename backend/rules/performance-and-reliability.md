# 12. Performance and Reliability

Write efficient backend code without premature optimization.

- Avoid unnecessary database calls.
- Avoid repeated expensive computations.
- Use pagination for potentially large collections.
- Consider concurrent request behavior.
- Preserve transaction consistency.
- Avoid blocking the Node.js event loop.
- Use appropriate asynchronous control flow.
- Handle external operation failures where applicable.
- Use existing timeout, retry, caching, and queue mechanisms.

Do not introduce Redis, message brokers, caching systems, or background workers unless required and authorized.

Retries must be bounded and safe for the operation being retried.

Do not blindly retry non-idempotent operations.

Do not sacrifice correctness or security for performance.
