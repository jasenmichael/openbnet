# 0024. wc2bne-linux: GUI design

- Status: Accepted
- Date: 2026-11-25 or earlier
- Change: wc2bne-linux decision 17 (docs/DECISIONS.md before the workspace layout)

`wc2bne-gui/`: one GTK 3 window with Play, Servers and Settings tabs, using only the command line. Missing programs are
installed with `pkexec` after showing the commands. It stays open while the game runs, uses the system theme and no
Blizzard artwork, and is tested as a real window against a stand-in `wc2bne`, driven through the accessibility interface.
