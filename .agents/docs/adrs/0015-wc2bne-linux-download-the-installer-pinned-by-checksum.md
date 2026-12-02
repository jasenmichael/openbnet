# 0015. wc2bne-linux: Download the installer, pinned by checksum

- Status: Accepted; superseded in part by 0018
- Date: 2026-11-25 or earlier
- Change: wc2bne-linux decision 8 (docs/DECISIONS.md before the workspace layout)

`install` uses `WC2BNE_SETUP`, then `.vendor`, then a download from two community hosts. Neither host
is trusted: one pinned SHA-256 decides. _Superseded in part by 0018: kept in the data folder, not `.vendor`._ Downloads are kept in `.vendor` so a second profile reuses them.
**Consequence:** a new War2Combat release needs a new pinned hash. If the script is copied elsewhere,
`.vendor` is created beside its parent directory.
