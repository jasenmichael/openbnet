# 0026. openbnet: how the four packages fit the workspace layout

- Status: Proposed <!-- Proposed → Accepted → (Deprecated | Superseded by NNNN) -->
- Date: 2026-12-01
- Change: [0001-adopt-workspace](../changes/0001-adopt-workspace/spec.md)

## Context

ADR 0002 adopts the workspace layout. openbnet already had four self-contained projects in different languages
(Bash, Python + GTK, Rust, TypeScript), each with its own AGENTS.md, docs, glossary and tests, and its own way of
recording plans and decisions.

## Decision

- Each package moves to `src/<package>/` whole, keeping its README, AGENTS.md (plus a `CLAUDE.md` of `@AGENTS.md`),
  GLOSSARY.md, LICENSE, `docs/` and tests. Package docs stay in the package: openbnet-server compiles
  `docs/CONFIGURATION.md` into a test.
- `project.node` is `packages`. openbnet-chat keeps npm and `package-lock.json`; its mise tasks call npm.
- wc2bne-linux and wc2bne-gui use the `other` stack, with hand-written `lint:`/`test:`/`build:` tasks in mise.toml.
- Build output: openbnet-server sets `target-dir` in `src/openbnet-server/.cargo/config.toml`, so plain `cargo` and
  mise both build into `build/openbnet-server/`. openbnet-chat's vite `outDir` is `build/openbnet-chat/`.
- openbnet-server's Dockerfile, compose file and systemd unit stay in its folder (build context `.`), not in `docker/`.
- Every decision is an ADR in `.agents/docs/adrs/`, named `NNNN-<package>-<title>.md` when it belongs to one package.
  wc2bne-linux's DECISIONS.md is now an index from its old decision numbers to ADRs 0008–0025.
- Change ids 0001–0003 are local (`change.mjs --local`): the repo had no GitHub issues. Later changes use GitHub issue
  numbers.
- Versions are lockstep from `VERSION`. version-sync writes Cargo.toml and package.json; `WC2BNE_VERSION` in
  `src/wc2bne-linux/lib/cli.sh` and `VERSION` in `src/wc2bne-gui/wc2bne_gui/__init__.py` are still updated by hand
  at release time (see the backlog).
- `GLOSSARY-MAP.md` stays at the root (`root.allow`), where the domain skills look for it.

## Consequences

- Existing checkouts have to move their git-ignored `data/` folders into `src/<package>/` after pulling.
- Package agents still read their package's AGENTS.md first; the root AGENTS.md adds the workflow.
- CI needs Xvfb, D-Bus and GTK 3 for wc2bne-gui's tests.

## Alternatives considered

- Splitting package docs into the root `docs/`: loses the self-contained packages and breaks openbnet-server's
  `include_str!` of its configuration docs.
- Converting openbnet-chat to pnpm now: a separate change; nothing else here needs it.
- Leaving wc2bne-linux's decision log as one file: other packages' decisions would then live somewhere else.
