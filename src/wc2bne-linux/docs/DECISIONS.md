# Decisions

wc2bne-linux's decisions are architecture decision records in [`.agents/docs/adrs/`](../../../.agents/docs/adrs/), with
the rest of the repo's decisions. "Decision N" elsewhere in the docs means the row below. Add new decisions with
`node scripts/workspace/change.mjs adr "wc2bne-linux: <title>"`; supersede old ones instead of editing them.

| Decision | ADR | Status |
|---|---|---|
| 1 | [0008. Run the original client under Wine](../../../.agents/docs/adrs/0008-wc2bne-linux-run-the-original-client-under-wine.md) | Accepted |
| 2 | [0009. Sandbox with bubblewrap](../../../.agents/docs/adrs/0009-wc2bne-linux-sandbox-with-bubblewrap.md) | Accepted |
| 3 | [0010. Two profiles with separate prefixes](../../../.agents/docs/adrs/0010-wc2bne-linux-two-profiles-with-separate-prefixes.md) | Accepted; superseded in part by 0018, 0019 |
| 4 | [0011. Use the gateway override value](../../../.agents/docs/adrs/0011-wc2bne-linux-use-the-gateway-override-value.md) | Accepted |
| 5 | [0012. Nested Xwayland with no window manager](../../../.agents/docs/adrs/0012-wc2bne-linux-nested-xwayland-with-no-window-manager.md) | Accepted |
| 6 | [0013. Wait for wineserver before leaving the sandbox](../../../.agents/docs/adrs/0013-wc2bne-linux-wait-for-wineserver-before-leaving-the-sandbox.md) | Accepted |
| 7 | [0014. Packaging (open)](../../../.agents/docs/adrs/0014-wc2bne-linux-packaging-open.md) | Superseded by 0022 |
| 8 | [0015. Download the installer, pinned by checksum](../../../.agents/docs/adrs/0015-wc2bne-linux-download-the-installer-pinned-by-checksum.md) | Accepted; superseded in part by 0018 |
| 9 | [0016. bats, testing through `install`](../../../.agents/docs/adrs/0016-wc2bne-linux-bats-testing-through-install.md) | Accepted |
| 10 | [0017. Monorepo](../../../.agents/docs/adrs/0017-wc2bne-linux-monorepo.md) | Accepted |
| 11 | [0018. One portable data folder, with a familiar game folder](../../../.agents/docs/adrs/0018-wc2bne-linux-one-portable-data-folder-with-a-familiar-game-fold.md) | Accepted |
| 12 | [0019. Editions, not profiles; shared maps only](../../../.agents/docs/adrs/0019-wc2bne-linux-editions-not-profiles-shared-maps-only.md) | Accepted |
| 13 | [0020. Wine's default architecture](../../../.agents/docs/adrs/0020-wc2bne-linux-wine-s-default-architecture.md) | Accepted |
| 14 | [0021. File check from recorded checksums](../../../.agents/docs/adrs/0021-wc2bne-linux-file-check-from-recorded-checksums.md) | Accepted |
| 15 | [0022. Functional Bash in small files; commands as the contract](../../../.agents/docs/adrs/0022-wc2bne-linux-functional-bash-in-small-files-commands-as-the-con.md) | Accepted |
| 16 | [0023. A lock per edition; reading without Wine](../../../.agents/docs/adrs/0023-wc2bne-linux-a-lock-per-edition-reading-without-wine.md) | Accepted |
| 17 | [0024. GUI design](../../../.agents/docs/adrs/0024-wc2bne-linux-gui-design.md) | Accepted |
| 18 | [0025. Recorded checksums mark an edition as installed](../../../.agents/docs/adrs/0025-wc2bne-linux-recorded-checksums-mark-an-edition-as-installed.md) | Accepted |
