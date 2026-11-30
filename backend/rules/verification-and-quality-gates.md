# 14. Verification and Quality Gates

Before declaring a task complete:

- Review all modified files.
- Review `git diff` and `git status`.
- Check for accidental or unrelated changes.
- Verify backend compilation where applicable.
- Run relevant unit tests.
- Run relevant integration tests when infrastructure is available.
- Run relevant lint checks.
- Ensure new code follows existing formatting conventions.
- Verify that dependencies were not modified.
- Verify that frontend files were not touched.
- Verify that no secrets or temporary artifacts were introduced.

Prefer targeted checks first, followed by broader backend checks when appropriate.

Use existing locally installed tools.

Do not download missing tools automatically.

Avoid running formatters or automated fixes against unrelated files.

If verification is blocked by missing dependencies, infrastructure, configuration, or permissions, report the blocker.

Distinguish clearly between:

- Passed.
- Failed.
- Not executed.
- Blocked.

A task must not be described as fully verified when required checks remain unexecuted.
