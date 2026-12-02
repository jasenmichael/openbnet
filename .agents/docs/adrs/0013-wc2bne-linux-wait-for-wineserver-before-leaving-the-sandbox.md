# 0013. wc2bne-linux: Wait for wineserver before leaving the sandbox

- Status: Accepted
- Date: 2026-11-25 or earlier
- Change: wc2bne-linux decision 6 (docs/DECISIONS.md before the workspace layout)

Leaving bubblewrap kills `wineserver` and lost registry writes, so `box` ends with
`wineserver -w`.
