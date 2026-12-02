# 0014. wc2bne-linux: Packaging (open)

- Status: Superseded by 0022
- Date: 2026-11-25 or earlier
- Change: wc2bne-linux decision 7 (docs/DECISIONS.md before the workspace layout)

_Superseded by 0022: the order is source, .deb, AppImage, Flatpak._

Current form is a script using the host's Wine. AppImage was recommended for sharing because it
keeps the existing sandbox: estimated 70-80 MB, measured from a stripped 32-bit Wine 9.0 whose
stripped copy wasn't run. Flatpak suits a public release better but needs rework. Not decided by
the owner; nothing built.
