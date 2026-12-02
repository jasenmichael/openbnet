# 0021. wc2bne-linux: File check from recorded checksums

- Status: Accepted
- Date: 2026-11-25 or earlier
- Change: wc2bne-linux decision 14 (docs/DECISIONS.md before the workspace layout)

`play` compares the checked files with checksums recorded at install, kept outside the sandbox. Chosen over a hash
table per edition as simpler; the installer itself is pinned.
