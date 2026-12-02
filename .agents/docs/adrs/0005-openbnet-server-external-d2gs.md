# 0005. openbnet-server: Use an external D2GS for Diablo II closed realms

- Status: Accepted
- Date: 2026-11-25
- Change: openbnet-server/docs/adr/0003-external-d2gs.md before the workspace layout

PvPGN doesn't include D2GS, the program that runs closed-realm games, and writing one means reimplementing Diablo II's game simulation. openbnet will replace `d2cs` and `d2dbs` and work with an existing D2GS.
