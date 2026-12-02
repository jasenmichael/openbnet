# 0009. wc2bne-linux: Sandbox with bubblewrap

- Status: Accepted
- Date: 2026-11-25 or earlier
- Change: wc2bne-linux decision 2 (docs/DECISIONS.md before the workspace layout)

The client executes a server-supplied DLL at login. Wine alone doesn't protect the user's files,
as it maps the whole filesystem to `Z:`. Bubblewrap is required; there is no unsandboxed mode.
**Consequence:** Flatpak isn't a drop-in replacement. Its sandbox would be coarser here: whole-app
network access, the host Wayland socket exposed, and one data directory for both profiles.
