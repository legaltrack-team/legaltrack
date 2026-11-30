# 15. Git Workflow and Safety

Follow `docs/git-workflow.md`.

The expected branching convention is:

`<type>/<task-id>-<summary>`

Branches originate from current `develop`.

Use scoped Conventional Commits:

`feat(cases): add filters`

Include the task reference in the commit body:

`Refs: <task-id>`

However, all Git write operations require explicit user authorization.

Allowed read-only operations include:

- `git status`
- `git diff`
- `git log`
- `git show`
- `git branch --show-current`

Do not execute without authorization:

- `git add`
- `git commit`
- `git push`
- `git pull`
- `git merge`
- `git rebase`
- `git checkout`
- `git switch`
- `git stash`
- `git reset`
- `git restore`
- `git clean`
- Creating or deleting branches.

Never use destructive Git commands to resolve unrelated repository problems.

Never overwrite, revert, or discard existing user changes.

If user changes overlap with the assigned task, preserve them and report unresolved conflicts.

Do not bypass Git hooks using `--no-verify`.

When explicitly authorized to merge, follow the repository requirement for `--no-ff` merges into `develop` after successful verification.

Do not automatically merge into `develop`.

Do not invent task IDs or issue references.

Record changes and verification steps in the issue when explicitly requested and access is available.
