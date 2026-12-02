# 0012. wc2bne-linux: Nested Xwayland with no window manager

- Status: Accepted
- Date: 2026-11-25 or earlier
- Change: wc2bne-linux decision 5 (docs/DECISIONS.md before the workspace layout)

The owner saw several windows, no cursor, and a windowed "fullscreen" on COSMIC, because the
compositor manages each Battle.net window separately.

Rejected:
- Wine virtual desktop: always drew a taskbar (kept only as the non-Wayland fallback).
- Wine `Managed=N`: a background click kills input.
- Testing without a window manager: hid the problem.
