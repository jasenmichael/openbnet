# 0020. wc2bne-linux: Wine's default architecture

- Status: Accepted
- Date: 2026-11-25 or earlier
- Change: wc2bne-linux decision 13 (docs/DECISIONS.md before the workspace layout)

Pure 32-bit environments are reported refused by Arch's Wine since about 10.9 and deprecated in Wine 11.
**Consequence:** 1.3 GB per edition on Wine 9.0 instead of about 570 MB, and old environments can't be converted.
