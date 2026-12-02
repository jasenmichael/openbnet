# 0023. wc2bne-linux: A lock per edition; reading without Wine

- Status: Accepted
- Date: 2026-11-25 or earlier
- Change: wc2bne-linux decision 16 (docs/DECISIONS.md before the workspace layout)

Two Wine servers on one registry overwrite each other: a gateway added during a game was lost. So one process at a time
may use an edition. Reading parses Wine's `user.reg`, because starting Wine took over 4 seconds per list.
