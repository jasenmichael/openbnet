# Issue tracker

Work is tracked as GitHub issues plus one change folder per issue in `.agents/docs/` (the workspace-changes skill).
Before the workspace layout, issues were local markdown under `.scratch/`; those are now change folders.

## Conventions

- **Idea, not ready:** one line in `.agents/docs/backlog.md`: `- <idea> — <why it matters> (YYYY-MM-DD)`.
- **Issue:** a GitHub issue (`gh issue create`). Its number is the change id.
- **Spec, plan, status:** `.agents/docs/changes/<id>-<slug>/{spec,plan,status}.md`, created with
  `node scripts/workspace/change.mjs new <slug> --issue <n>`. Tasks are the checkbox lines in `plan.md`; there is no
  separate ticket file. Name the package in the slug or title when a change belongs to one (`openbnet-chat-pwa`).
- **Shipped:** `node scripts/workspace/change.mjs archive <id>` moves the folder to `.agents/docs/changes/archive/`.
- Triage state is a GitHub label (see `triage-labels.md`); while the change is in flight, `status.md` says where it is.

## When a skill says "publish to the issue tracker"

Open a GitHub issue, then create its change folder. With no `gh` and no GitHub access, use
`change.mjs new <slug> --local` and say so in the spec.

## When a skill says "fetch the relevant ticket"

Read the change folder (`node scripts/workspace/change.mjs show <id>`) and the GitHub issue (`gh issue view <n>`).

## Wayfinding operations

Used by `/wayfinder`. The **map** is the change's `spec.md` (Notes / Decisions so far / Fog), and each **child** is a
task line in its `plan.md`.

- **Child ticket:** `- [ ] T<n> … — depends: T<m>`. The question goes in the task title or in a short section below.
- **Frontier:** `node scripts/workspace/change.mjs tasks <id> --open`; first unblocked task by number wins.
- **Claim:** name the task as the open task in `status.md` before any work.
- **Resolve:** write the answer in the spec (or an ADR), then `node scripts/workspace/change.mjs tick <id> T<n>`.
