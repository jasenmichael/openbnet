# Adopt the workspace layout

- Change: `0001-adopt-workspace` · Issue: — (local id; the repo had no GitHub issues) · Type: chore
- Branch: `jasenmichael/workspace-adopt-skill-usage`
- Status: Approved <!-- Draft → Approved → Built → Shipped -->
- Created: 2026-12-01

## Summary

Bring openbnet and its four packages (wc2bne-linux, wc2bne-gui, openbnet-server, openbnet-chat) to the standard
workspace layout. Packages move to `src/<package>/`, plans and decisions move to `.agents/docs/`, and one task contract
(`mise run ci`) runs every package's lint, tests and build, locally and in CI.

## Problem

Each project lived in its own root folder with its own conventions. Plans were in `.scratch/` and `tasks/`, and
decisions in two different formats. Nothing ran every package's tests together, and there was no CI, changelog or
single version.

## Goals

- The layout that `scripts/workspace/doctor.mjs` checks, with no errors.
- Every package builds and passes its tests after each phase, and CI runs them all.
- Docs and agent instructions describe the new paths and the change → plan → status workflow.

## Non-goals

- Behaviour changes. Build output locations are the only exception.
- Switching openbnet-chat from npm to pnpm.
- Deleting anything.

## Requirements

- R1 Every package lives in `src/<package>/`, moved with `git mv`, and every path reference is updated.
- R2 Plans, specs and decisions live in `.agents/docs/` (changes, archive, adrs), with no content lost.
- R3 Build output goes to `build/<package>/` (cargo target-dir, vite outDir).
- R4 `mise run ci` runs doctor, lint, test and build for all four packages; GitHub CI runs it.
- R5 Root and package docs (README, AGENTS.md, SPEC, ROADMAP, CHANGELOG, docs/) match the new layout and workflow.

## Acceptance criteria

- [ ] R1: `git grep` finds no stale `../openbnet-server`-style paths outside history; each package's tests pass from `src/`.
- [ ] R2: `.scratch/` and `openbnet-chat/tasks/` are gone; their content is in change folders; the ADRs are numbered.
- [ ] R3: `build/openbnet-server/release/openbnet` and `build/openbnet-chat/index.html` exist after `mise run build`.
- [ ] R4: `mise run ci` passes locally and on the PR.
- [ ] R5: No doc points at a moved path.

## Design notes

The full audit, with every move and reference, is [plan.md](plan.md). Decisions D1–D4 there were made without the
owner because none of them deletes anything or is hard to reverse.

## Impact on SPEC.md

Creates SPEC.md as an index of the four packages' specs.

## Open questions

None.
