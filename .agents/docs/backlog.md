# Backlog

Unrefined ideas, newest first. One line each: `- <idea> — <why it matters> (YYYY-MM-DD)`.

When one is picked up, open a GitHub issue for it, run
`node scripts/workspace/change.mjs new <slug> --issue <n>`, and delete the line here.


- Let version-sync write `WC2BNE_VERSION` (src/wc2bne-linux/lib/cli.sh) and `VERSION` (src/wc2bne-gui/wc2bne_gui/__init__.py) — today they are bumped by hand, so a release can ship with a stale version (2026-12-01)
- Move openbnet-chat from npm to pnpm — every other node tool in the workspace assumes pnpm (2026-12-01)
- openbnet-server: track CI for the Postgres and PvPGN reference tests (opt-in today) — they only run by hand (2026-12-01)
