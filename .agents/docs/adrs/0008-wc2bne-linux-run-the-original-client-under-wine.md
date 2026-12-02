# 0008. wc2bne-linux: Run the original client under Wine

- Status: Accepted
- Date: 2026-11-25 or earlier
- Change: wc2bne-linux decision 1 (docs/DECISIONS.md before the workspace layout)

Reverse engineering showed the client's own networking already works with both Battle.net and
PvPGN, and the version check needs unmodified files.
**Consequence:** the host needs 32-bit Wine, and there is no native binary.
