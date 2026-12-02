# CLAUDE.md

Instructions for Claude when working in this repository.

## Project

Interactive map of Hungarian village folk dances (Vite + TypeScript + MapLibre GL).
See `README.md` for features and data pipeline.

| Command                 | Purpose                                                            |
| ----------------------- | ------------------------------------------------------------------ |
| `npm test`              | Unit tests (Vitest, files in `tests/`)                             |
| `npm run test:coverage` | Unit tests with the 80% coverage gate (as CI runs them)            |
| `npm run lint`          | ESLint (fails on any warning)                                      |
| `npm run typecheck`     | TypeScript check of the app, the pipeline and the tests            |
| `npm run format`        | Format everything with Prettier (`format:check` only checks)       |
| `npm run build`         | Typecheck + production build                                       |
| `npm run check`         | Everything CI runs: format check, lint, coverage, typecheck, build |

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

Before you open the PR, `npm run check` must pass. It runs what CI runs: the Prettier check, lint,
the tests with the 80% coverage gate, typecheck and build.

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

### 8. Report

End with a short summary: the PR link, what changed, tests added, review rounds run,
related findings fixed, and links to the issues filed.

## Architecture

| Layer            | Where                                                                      | Rules                                                                                         |
| ---------------- | -------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Pure logic       | `src/lib/*.ts`, `scripts/lib/*.ts`                                         | No DOM or map access (except returning HTML strings). Fully unit tested.                      |
| App shell        | `src/main.ts`                                                              | Wires state, DOM events and the MapLibre map together. Not unit tested, so keep it thin.      |
| Data pipeline    | `scripts/*.ts`                                                             | Run by hand (`npm run data:*`). Writes the committed files in `public/data/` and `src/data/`. |
| Shared contracts | `src/types.ts`, `src/lib/dialects.ts`, `src/lib/style.ts`, `src/config.ts` | Used by **both** the app and the pipeline. A change here can make the committed data stale.   |

## Engineering rules for future builders

These come from the architecture review of December 2026. The `lib/` modules and the pipeline are
in good shape: small pure functions with tests and clear comments. Most of the risk is in
`src/main.ts` and in the contract between generated data and code. Follow these rules, and check
"Known violations" below before you touch an area.

1. **Keep `src/main.ts` thin.** Put any new decision logic (what to show, what to select, what to
   frame) in `src/lib/` as a pure function with a test, and call it from `main.ts`. Do not add more
   module-level `let` state to `main.ts`. It already has about ten loosely related flags
   (`ready`, `dataReady`, `audioOnly`, `openIndex`, `openGroup`, …) whose interactions no test
   covers, so a bug there is found only by manual review.
2. **Refer to villages by id, never by array index.** An index into `shown` goes stale whenever a
   filter changes. Comments in `main.ts` already work around this twice (`applyFilter`, `shownIndex`).
3. **One source of truth per constant.** Export layer ids, palette values and layout sizes from one
   module and import them everywhere else. Follow the `REGION_LAYERS` pattern in `src/lib/style.ts`.
   Do not repeat a string layer id or a pixel size that the CSS also defines.
4. **Generated data must match the code.** If you change anything the pipeline reads (sub-region ids
   or tags in `dialects.ts`, `SHADES_PER_GROUP` or `SHADE_CONFUSABLE` in `style.ts`, `rivers.ts`,
   `MAP_BOUNDS`), run the matching `npm run data:*` step and commit the regenerated files in the same
   PR. Each committed data file should have a test that reads it and checks it against the code,
   like `tests/dialects.test.ts` and `tests/rivers.test.ts`.
5. **Treat every fetched file as untrusted input.** Check `res.ok`, handle failure so the user can
   see it (for example, a message in the sidebar), and narrow `any` JSON to typed data at the
   boundary. Never let a missing optional layer stop the core map from working.
6. **Escape all data in HTML templates.** UI is built with template strings and `innerHTML`, so
   pass every value that comes from data or user input through `esc()`. Only `data-i18n-html`
   strings from our own string table may contain markup.
7. **Browser code must not use Node APIs, and scripts must not depend on the DOM.** This is
   enforced: `tsconfig.app.json` (`src/`) has no Node types, `tsconfig.node.json` (`scripts/`) has
   no DOM, and ESLint forbids Node globals and `node:` imports in `src/`. `src/lib/` is also kept
   pure by lint: no DOM or browser globals, no `fetch`, and only type imports from `maplibre-gl`.
   If lint stops you, pass the value in from `src/main.ts` instead of disabling the rule.
8. **Every user-visible string goes in both languages** in `src/lib/i18n.ts` (`STRINGS.en` and
   `STRINGS.hu`). A key missing from `hu` fails the typecheck only because `t()` and `tn()` index
   `STRINGS[current]`, and an extra `hu` key is not caught at all, so compare both blocks yourself.
9. **Remove dead code** instead of leaving it for later (for example, an unused export).
10. **CI must be green, and keep the gates where they are.** `.github/workflows/ci.yml` runs
    `format:check`, lint, typecheck, the tests with coverage and the build on every PR. Do not lower
    the 80% coverage thresholds in `vite.config.ts`, add files to its coverage `exclude` list, or
    add `eslint-disable` comments to get a PR through: add tests or fix the code. Coverage leaves
    out only the entry points (`src/main.ts` and `scripts/*.ts`), so logic placed there is untested. That is one more reason for rule 1.
11. **Format with Prettier, not by hand.** Run `npm run format` before committing. Generated data
    (`public/data/`, `src/data/`, `data/`) is in `.prettierignore` and must stay compact.

### Known violations (refactoring backlog)

Fix these when you work in the area, or as their own task. Remove an entry when it is fixed.

- **`main.ts` is a 600+ line module with no tests.** Pull out, in this order: (a) pure decisions
  (`visibleRegions`, the main-dialect tick logic in the `#dialects` change handler, the
  "film to scroll back to" logic in the sound switch) into `src/lib/` with tests; (b) UI
  sections (search combobox, panel and player, filter list, HTML labels) into their own modules
  that take their dependencies as parameters.
- **`openIndex` is an index into `shown`.** Replace it with the open village's id (rule 2).
- **Duplicated constants.**
  - `HISTORIC_LAYERS` in `main.ts` repeats layer ids from `style.ts` and has no test. Export it
    from `style.ts`, as `REGION_LAYERS` is.
  - Layout numbers in `main.ts` copy `style.css` by hand: `332`/`340` (desktop `#sidebar`, 300 px
    plus 16 px margins), `396` (desktop `#panel`, 380 px plus 16 px), `640` (the phone
    `@media (max-width: 640px)` breakpoint, also used as `innerWidth > 640`) and `196` (the height
    of the collapsed title card on phones).
  - The `prefers-reduced-motion` check is repeated in `frameVillages` and `goToVillage`.
  - The country code tables are repeated in `i18n.ts`, `scripts/lib/geocode.ts` and
    `scripts/build-data.ts`.
  - Capitalisation is repeated: `capitalise` in `i18n.ts` and `title` in `panel.ts`.
- **`dialects.geojson` has no contract test.** Nothing checks that its `dialect`, `group` and
  `color` values still match `DIALECT_GROUPS` and the palette. If you rename a sub-region id
  without running `npm run data:regions`, its region silently disappears from the map.
- **`dialects.geojson` is requested and parsed twice**: once as a map source in `buildStyle` and
  again by `addDialectRegions` for the labels.
- **Dead code:** `ARCHIVE_URL` in `src/config.ts` is unused (`archiveBase()` in `i18n.ts` replaced it).
- **Bundle size:** `vite.config.ts` raises `chunkSizeWarningLimit` to 1200 kB to hide the
  single ~820 kB app chunk, which is mostly MapLibre. Do not raise it again. If a feature pushes
  past the limit, split the code.
