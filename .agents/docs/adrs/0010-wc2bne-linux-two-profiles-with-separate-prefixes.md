# 0010. wc2bne-linux: Two profiles with separate prefixes

- Status: Accepted; superseded in part by 0018, 0019
- Date: 2026-11-25 or earlier
- Change: wc2bne-linux decision 3 (docs/DECISIONS.md before the workspace layout)

_Superseded in part by 0018 and 0019: now editions, with shared maps and `official` optional._

PvPGN communities use 2.0.2.0 and the installer's plugins; the GoG build, 2.0.2.1, is for Blizzard's
server. Separate prefixes keep settings and keys apart.
**Consequence:** about 650 MB each, mostly Wine's `windows` directory.
