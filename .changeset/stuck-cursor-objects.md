---
"@normanaranez/react-gridwise": patch
---

- A server that keeps returning an empty page with the same `nextCursor` now stops paging with an error and **Retry** in every mode. Cursors are compared by value, so an object cursor rebuilt on every response (`{ page: 1 }`) is caught too; before, it was requested forever. Plain infinite scroll (`fetchPage` without grouping) had no such check at all and now has one.
- Calling `row.toggleExpanded()` on a server grouping "load more" row no longer rewrites "Expand all" in the expanded state.
