# 5. Task Execution Workflow

For every development task, follow this workflow.

## Step 1 — Analyze

- Understand the user's requirements.
- Inspect the current Git status without modifying it.
- Locate relevant backend modules.
- Read existing implementations and tests.
- Identify affected business rules and API contracts.
- Check relevant architecture decisions.
- Identify possible security and database implications.

Never assume that a file, function, method, or API exists without verifying it.

## Step 2 — Plan

For non-trivial tasks, provide a short implementation plan.

Determine:

- Which files need changes.
- Which existing components can be reused.
- Whether database changes are required.
- Which tests must be added or updated.
- Whether the task crosses protected boundaries.

Do not request approval for ordinary in-scope backend changes.

Request approval only when required by restrictions or when a material business decision cannot be safely inferred.

## Step 3 — Implement

- Make the smallest sufficient changes.
- Follow existing patterns.
- Reuse existing functionality.
- Preserve backward compatibility whenever possible.
- Handle errors and edge cases.
- Add or update relevant tests.

## Step 4 — Verify

- Review the resulting diff.
- Run relevant backend tests.
- Run appropriate backend lint and build checks.
- Verify that no forbidden files were modified.
- Verify that dependencies remain unchanged.
- Verify that existing user changes remain intact.

## Step 5 — Report

Summarize:

- What was implemented.
- Which important files were changed.
- Which checks were executed.
- Which checks passed or failed.
- Which checks could not be executed.
- Remaining risks or required user actions.

Never claim that a check passed if it was not actually executed.
