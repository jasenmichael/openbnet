# 0017. wc2bne-linux: Monorepo

- Status: Accepted
- Date: 2026-11-25 or earlier
- Change: wc2bne-linux decision 10 (docs/DECISIONS.md before the workspace layout)

Everything for this launcher lives in `wc2bne-linux/`; the root holds only an index. `.vendor/` stays at
the root because other projects will share it.
