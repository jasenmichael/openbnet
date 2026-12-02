# 0018. wc2bne-linux: One portable data folder, with a familiar game folder

- Status: Accepted
- Date: 2026-11-25 or earlier
- Change: wc2bne-linux decision 11 (docs/DECISIONS.md before the workspace layout)

Everything lives in one movable folder, in `data/` when run from source. The game folder is visible like on Windows, with
Wine hidden in `.wine/`. The sandbox mounts it at `C:\war2`, because a symlink from inside `.wine` would make a
directory loop. Settings travel with the folder. Only the folder's
location may be remembered in `~/.config` (added for the GUI).
**Consequence:** a visible `.exe` can be started outside the
sandbox by mistake.
