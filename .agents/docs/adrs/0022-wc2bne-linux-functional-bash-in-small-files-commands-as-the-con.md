# 0022. wc2bne-linux: Functional Bash in small files; commands as the contract

- Status: Accepted
- Date: 2026-11-25 or earlier
- Change: wc2bne-linux decision 15 (docs/DECISIONS.md before the workspace layout)

Split for readability and a possible rewrite. The command line, exit codes and `--porcelain` formats are the interface,
tested only from outside. Install methods come in order: source, `.deb`, AppImage, Flatpak.
