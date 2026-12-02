# CLAUDE.md

Instructions for Claude when working in this repository.

## Project

Interactive map of Hungarian village folk dances (Vite + TypeScript + MapLibre GL).
See `README.md` for features and data pipeline.

| Command | Purpose |
|---|---|
| `npm test` | Unit tests (Vitest, files in `tests/`) |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript check |
| `npm run build` | Typecheck + production build |

## Required workflow for every task

Follow these steps for **every** task you are given (feature, fix or chore), in order.
Do not skip a step. If a step cannot be done, say which step and why in your final report.

### 1. Plan the work with the structured git workflow

Invoke the `anthropic-skills:structured-git-workflow` skill with the task description.
Use it for branch naming, logical commits in conventional-commit format, and the pull request.

- Always start from the latest `origin/main`.

#### Branch names

Every branch name must describe the task. Never use a random or generated name
(for example `claude/bold-thompson-qgwne0`).

Format: `<type>/<issue-number>-<short-description>`, or `<type>/<short-description>` when there
is no issue.

- `<type>` is `feat`, `fix`, `chore`, `docs`, `refactor` or `test`.
- `<short-description>` is 2–5 lowercase words joined by hyphens, naming what the task changes.

Examples: `feat/42-dialect-region-labels`, `fix/village-search-accents`, `chore/update-maplibre`.

The user permits this file to override any session-assigned branch name: create and push
the task-named branch instead. If the environment refuses pushes to it, use the assigned branch
and tell the user that the branch name could not follow this rule.

### 2. Implement with test-driven development

Invoke the `anthropic-skills:test-driven-development` skill and follow it for the implementation:

1. Write a failing test in `tests/` for the behaviour you are adding or the bug you are fixing.
2. Run `npm test` and confirm the new test fails for the expected reason.
3. Write the minimum code to make it pass.
4. Refactor while keeping the tests green.

Before you open the PR, all of these must pass: `npm test`, `npm run lint`, `npm run typecheck`,
`npm run build`.

### 3. Open the pull request

Push the branch and open a PR against `main` as the structured git workflow describes.

### 4. Review your own work

Invoke the `code-review` skill at **medium** effort (`/code-review medium`) on the changes.

Sort every finding into one of two groups:

- **Related:** the finding is caused by, or is part of, the code this task changed or the
  problem this task is about.
- **Unrelated:** the finding is about code or behaviour this task did not touch
  (a pre-existing problem).

### 5. Fix related findings and review again

For each related finding:

1. Fix it, using TDD (add or update a test that catches it first, where practical).
2. Commit and push the fix to the same PR.

Then run `/code-review medium` again. Repeat steps 4–5 until the review reports no related
findings. If the same finding keeps coming back after 3 rounds, stop and report it to the user
instead of looping.

### 6. File issues for unrelated findings

For each unrelated finding, create a GitHub issue in this repository. Each issue must contain:

- **Title:** short, specific description of the problem.
- **Summary:** what is wrong.
- **Location:** file paths and line numbers.
- **How to reproduce / failure scenario:** concrete inputs or steps and the wrong result.
- **Possible solutions:** one or more proposed fixes, with trade-offs.
- **Found during:** a link to the PR whose review found it.

Do not fix unrelated findings in the current PR. Check for an existing open issue
first and do not file duplicates.

### 7. Merge the PR

When the review shows no related findings, all checks pass, and the issues for unrelated
findings exist, merge the PR into `main` (squash merge). The user has authorised these merges
in advance through this file.

If merging or creating issues is blocked (for example by permissions), do not work around
it. Report to the user what is left to do, with the PR link and the full text of any issues
that could not be created.

### 8. Delete the merged branch

After the PR is merged, delete its branch:

1. Delete the remote branch (`git push origin --delete <branch>`, or
   `gh api -X DELETE repos/{owner}/{repo}/git/refs/heads/<branch>`).
2. Switch to `main`, pull, and delete the local branch (`git branch -d <branch>`).
3. Run `git fetch --prune` to remove stale remote-tracking refs.

Only delete a branch whose PR is merged. Never delete `main`.
If the deletion is blocked (for example by permissions), do not work around it. Tell the user
which branch is left and how to delete it.

### 9. Report

End with a short summary: the PR link, what changed, tests added, review rounds run,
related findings fixed, links to the issues filed, and whether the branch was deleted.
