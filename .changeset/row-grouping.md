---
'@normanaranez/react-datagrid': minor
---

Row grouping & aggregation:

- Group by one or more columns from the group bar, a header menu, or the new **Row groups** section of the columns sidebar.
- Group rows show `meta.aggregation` (sum, avg, min, max, count or a function) and a row count; blank values share a "(Blank)" group.
- `groupDefaultExpanded` opens the first N levels (`-1` = all) once per group, so collapsed groups stay collapsed.
- Tri-state group checkboxes select every row in a group; clicking a group row selects its rows.
- `role="treegrid"` with `aria-level`; `→`/`←` expand and collapse groups, `Enter` toggles, `←` on a row moves to its group.
- Server-side grouping: new `fetchGroups` prop loads one level of groups at a time (paged, with server `aggregates`), and `fetchPage` now receives `groupKeys` for the rows of an opened group. At most 6 requests in flight; query changes cancel stale ones. Footer totals combine top-level aggregates (weighted average).
- Exports include the rows inside collapsed groups.
- Expanded rows no longer collapse when the data changes.
