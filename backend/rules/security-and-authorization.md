# 10. Security and Authorization

Security is a mandatory part of backend development.

- Follow existing authentication and authorization mechanisms.
- Reuse existing guards, decorators, policies, and permission checks.
- Validate user-controlled input.
- Enforce object-level authorization.
- Verify resource ownership and organizational boundaries where applicable.
- Prevent unauthorized access through direct object identifiers.
- Treat client-provided identifiers and claims as untrusted unless verified.

Never:

- Bypass authentication.
- Disable guards to make an endpoint work.
- Weaken authorization checks.
- Grant broader permissions than required.
- Trust frontend validation as a security mechanism.
- Expose secrets, passwords, tokens, or sensitive data.
- Hardcode credentials.
- Log authorization headers or sensitive payloads.
- Return stack traces to API consumers.

Preserve the project's existing distinction between `401`, `403`, and `404` responses.

Do not expose resource existence to unauthorized users when existing security policies prohibit it.

Consider:

- SQL injection.
- Mass assignment.
- Broken access control.
- IDOR/BOLA vulnerabilities.
- Resource exhaustion.
- Race conditions.
- Sensitive data exposure.
- Cross-tenant data leakage, where applicable.

Do not weaken security mechanisms to satisfy tests.
