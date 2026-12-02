# 0011. wc2bne-linux: Use the gateway override value

- Status: Accepted
- Date: 2026-11-25 or earlier
- Change: wc2bne-linux decision 4 (docs/DECISIONS.md before the workspace layout)

A server can replace `Battle.net gateways` but not `Override Battle.net gateways`.
**Consequence:** once set, the override replaces the normal list until `gateway reset`. Changes start from a copy of
the list in effect, so adding one server doesn't hide the others.
