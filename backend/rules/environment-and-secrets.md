# 16. Environment and Secrets

Treat credentials and configuration secrets as sensitive.

- Use existing environment variable conventions.
- Follow `.env.example` and backend documentation.
- Never commit local credentials.
- Never expose secret values in responses.
- Never hardcode environment-specific URLs or credentials.
- Never replace existing environment variables without authorization.

If environment configuration is missing, report the required variable names without inventing secret values.

Changes to `.env.example` require authorization under the protected configuration rules.

Do not access production systems, external services, or production databases without explicit authorization.
