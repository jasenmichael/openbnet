# Plan: Adopt the workspace layout

Spec: [spec.md](spec.md) · Issue: — · Branch: `jasenmichael/workspace-adopt-skill-usage` · PR: —

This is the workspace-adopt audit report, kept as the plan. Tasks are ticked in the commit that does them.


- Audited: 2026-12-01 at 4b8bc63 (main), plus openbnet-chat copied in as b600270 "add openbnet-chat v1"
- Doctor: 19 errors, 2 warnings
- Risk: medium. Four packages move to `src/`. Runtime paths are package-relative (sibling lookups, `include_str!`, Docker contexts), so they survive the move. Git-ignored local data (`<pkg>/data/`) in existing checkouts stays at the old path, though, and the owner has to move it.
- Packages found: wc2bne-linux (bash, `other`, `wc2bne-linux/`), wc2bne-gui (python/GTK, no pyproject, `other`, `wc2bne-gui/`), openbnet-server (`rust`, `openbnet-server/`), openbnet-chat (TypeScript + Vite, npm, `node`, `openbnet-chat/`)
- Proposed `project.node`: `packages`, because there is one node package next to rust, python and shell packages
- VERSION will be: 0.1.0 (no tags. Every package says 0.1.0: Cargo.toml, package.json, `WC2BNE_VERSION`, `wc2bne_gui.VERSION`)

## Summary

The four packages move to `src/<pkg>/` with their own README, AGENTS.md, GLOSSARY, docs and tests. Root gains AGENTS/CLAUDE/SPEC/ROADMAP/CHANGELOG/VERSION/mise.toml, `.agents/`, `.github/` (CI + release).
`.scratch/` (wc2bne-gui spec and tickets, shipped) becomes an archived change; openbnet-chat's `tasks/plan.md` + `todo.md` become an in-flight change folder; server ADRs and wc2bne-linux's DECISIONS.md become `.agents/docs/adrs/`.
Build output moves to `build/openbnet-server/` (cargo target-dir) and `build/openbnet-chat/` (vite outDir); docs follow.
Nothing is deleted. No behaviour changes except build output locations.
Could break: the owner's local data folders and an installed desktop menu entry in the main checkout (see "After merge").

## Decide

None of these need the owner before applying. Each has a default that can be changed later.

- [x] D1 Change ids: the repo tracks issues locally and has no GitHub issues, so change folders use `--local` ids (0001 adopt, 0002 wc2bne-gui archived, 0003 openbnet-chat). Later changes should use GitHub issue numbers. Recommendation: accept.
- [x] D2 openbnet-chat keeps **npm** (package-lock.json) instead of pnpm. Its mise tasks call npm. Recommendation: keep, because switching the lockfile is a separate change.
- [x] D3 Versions: lockstep at 0.1.0. `version:sync` covers Cargo.toml and package.json. `wc2bne-linux/lib/cli.sh` and `wc2bne_gui/__init__.py` still hold their own literal versions (version-sync cannot write them). Recommendation: follow-up in the backlog.
- [x] D4 Dockerfile, compose.yaml and the systemd unit stay inside `src/openbnet-server/` (package-specific, context `.`), not root `docker/`.

## Phase 1: Additive (no behaviour change)

- [x] T1 [infra] Create .agents/workspace.json (packages: wc2bne-linux:other, wc2bne-gui:other, openbnet-server:rust, openbnet-chat:node, profiles: core,ui,api, root.allow: GLOSSARY-MAP.md) — skills: incremental-implementation — verify: node scripts/workspace/doctor.mjs
- [x] T2 [infra] `scaffold.mjs apply`: CLAUDE.md, SPEC.md, ROADMAP.md, CHANGELOG.md, VERSION, .gitattributes, .editorconfig, .agents/docs/{templates,adrs,changes,backlog.md}, .github/, docs/ skeleton, scripts/workspace/, .claude/skills link. Existing README, AGENTS.md, LICENSE and .gitignore are untouched here. — skills: incremental-implementation — verify: node scripts/workspace/doctor.mjs
- [x] T3 [docs] Save this report as .agents/docs/changes/0001-adopt-workspace/plan.md, with spec.md and status.md — skills: incremental-implementation — verify: node scripts/workspace/doctor.mjs

## Phase 2: Docs and agent files

- [x] T4 [docs] Rewrite root AGENTS.md from the template and keep its monorepo rules (per-package AGENTS.md, .vendor, no game files/keys, GPL). CLAUDE.md is `@AGENTS.md` — skills: incremental-implementation — verify: node scripts/workspace/doctor.mjs
- [x] T5 [docs] `.scratch/wc2bne-gui/` → `.agents/docs/changes/archive/0002-wc2bne-gui/` (spec.md, issues/). References: wc2bne-gui/AGENTS.md:4 — skills: incremental-implementation — verify: node scripts/workspace/doctor.mjs
- [x] T6 [docs] `openbnet-chat/tasks/plan.md` → `.agents/docs/changes/0003-openbnet-chat/spec.md`. `tasks/todo.md` → `plan.md` (workspace task lines + the original details). Its status section goes to `status.md`. References: openbnet-chat/AGENTS.md:3,8, docs/ANDROID.md:3 — skills: incremental-implementation — verify: node scripts/workspace/doctor.mjs
- [x] T7 [docs] `openbnet-server/docs/adr/0001..0005` → `.agents/docs/adrs/0003..0007-openbnet-server-*.md` — skills: incremental-implementation — verify: node scripts/workspace/doctor.mjs
- [x] T8 [docs] `wc2bne-linux/docs/DECISIONS.md` (18 decisions) → `.agents/docs/adrs/0008..0025-wc2bne-linux-*.md`. DECISIONS.md stays as an index (decision N → ADR), so "decision 17" references still resolve — skills: incremental-implementation — verify: node scripts/workspace/doctor.mjs
- [x] T9 [docs] Rewrite docs/agents/{issue-tracker,domain,triage-labels}.md for change folders and `.agents/docs/adrs/` — skills: incremental-implementation — verify: node scripts/workspace/doctor.mjs
- [x] T10 [docs] Root README, SPEC.md (index of package specs), ROADMAP.md (Now/Next/Later from package roadmaps), CHANGELOG.md, docs/{index,install,usage,development}.md — skills: incremental-implementation — verify: node scripts/workspace/doctor.mjs

## Phase 3: Source moves (one package per task)

- [x] T11 [infra] `wc2bne-linux/` → `src/wc2bne-linux/`. References: README.md, GLOSSARY-MAP.md, wc2bne-gui README/AGENTS (siblings, unchanged), `../.vendor` → `../../.vendor` (AGENTS.md:44) — skills: incremental-implementation — verify: cd src/wc2bne-linux && bats test
- [x] T12 [infra] `wc2bne-gui/` → `src/wc2bne-gui/`. Sibling lookup `../wc2bne-linux/wc2bne` still works — skills: incremental-implementation — verify: cd src/wc2bne-gui && python3 -m test
- [ ] T13 [infra] `openbnet-server/` → `src/openbnet-server/`. References: `../.vendor` (AGENTS.md:5, docs/TESTING.md:28, tests/reference.rs:3), VPS.md update command — skills: incremental-implementation — verify: mise run test:openbnet-server
- [ ] T14 [infra] `openbnet-chat/` → `src/openbnet-chat/`. References: `../../../openbnet-server/assets/openbnet.toml` (test/integration), docs — skills: incremental-implementation — verify: mise run test:openbnet-chat

## Phase 4: Tooling

- [ ] T15 [infra] mise.toml: node, rust, python, bats. Tasks lint/test/build per package. `mise run ci`. CI workflow installs GTK/Xvfb for wc2bne-gui — skills: incremental-implementation — verify: node scripts/workspace/doctor.mjs
- [ ] T16 [infra] Build output → `build/<pkg>/`: `src/openbnet-server/.cargo/config.toml` (target-dir), vite `outDir`, capacitor `webDir`, `test/fakes/serve.ts`, eslint ignores. Docs follow (`target/release/openbnet` → `build/openbnet-server/release/openbnet`) — skills: incremental-implementation — verify: node scripts/workspace/doctor.mjs
- [ ] T17 [infra] `mise run version:sync` (no-op at 0.1.0), skills sync, doctor green — skills: incremental-implementation — verify: node scripts/workspace/doctor.mjs

## Phase 5: Approved decisions

- [ ] T18 [infra] None (no deletions) — skills: incremental-implementation — verify: node scripts/workspace/doctor.mjs

## Moved paths

| From | To |
|---|---|
| `wc2bne-linux/` | `src/wc2bne-linux/` |
| `wc2bne-gui/` | `src/wc2bne-gui/` |
| `openbnet-server/` | `src/openbnet-server/` |
| `openbnet-chat/` | `src/openbnet-chat/` |
| `.scratch/wc2bne-gui/` | `.agents/docs/changes/archive/0002-wc2bne-gui/` |
| `openbnet-chat/tasks/{plan,todo}.md` | `.agents/docs/changes/0003-openbnet-chat/{spec,plan,status}.md` |
| `openbnet-server/docs/adr/*` | `.agents/docs/adrs/0003–0007-openbnet-server-*` |
| `wc2bne-linux/docs/DECISIONS.md` sections | `.agents/docs/adrs/0008–0025-wc2bne-linux-*` |
| `openbnet-server/target/` (ignored) | `build/openbnet-server/` |
| `openbnet-chat/dist/` (ignored) | `build/openbnet-chat/` |

## Open PRs affected

None (no open PRs).

## After merge (owner's main checkout)

- Remove the untracked `openbnet-chat/` before pulling. It is now in git under `src/openbnet-chat/`.
- Git-ignored data stays at the old paths: move `wc2bne-linux/data/` → `src/wc2bne-linux/data/` (the launcher defaults to `<package>/data`), and `openbnet-server/data/` → `src/openbnet-server/data/` (compose and `--data` defaults). The root `data/` is untouched.
- Re-add the desktop menu entry from wc2bne-gui (Settings) if it pointed at the old path.
- A server running from the old `openbnet-server/target/` keeps running. Rebuild after pulling, from `src/openbnet-server`.

## Not changing

- `GLOSSARY-MAP.md` stays at the root (`root.allow`), because the domain-modeling skills look for it there.
- Package docs stay in `src/<pkg>/docs/`. openbnet-server compiles `docs/CONFIGURATION.md` into a test (`include_str!`).
- Package LICENSE/NOTICE/GLOSSARY/AGENTS files stay in their packages. Each package gets a `CLAUDE.md` = `@AGENTS.md`.
- `.vendor/` stays git-ignored at the root.

## Close-out

- [ ] T19 [docs] Mark the spec Built, update status.md, open the PR — skills: workspace-changes, workspace-git — verify: mise run ci
