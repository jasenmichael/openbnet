# 0016. wc2bne-linux: bats, testing through `install`

- Status: Accepted
- Date: 2026-11-25 or earlier
- Change: wc2bne-linux decision 9 (docs/DECISIONS.md before the workspace layout)

Chosen over plain Bash for per-test isolation and reporting. Development only. The owner agreed the
boundary: the `install` command, with stand-ins for `bwrap`, `wine` and `curl`.
