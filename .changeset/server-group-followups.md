---
"@normanaranez/react-gridwise": minor
---

- New locale key `serverCursorStuck`: the message shown when the server keeps returning an empty page with the same `nextCursor`. It replaces the English text that showed under the translated error heading, so you can translate it like every other string.
- In headless code, TanStack's own `row.toggleExpanded()` and `row.getToggleExpandedHandler()` now open and close server groups after "Expand all": a last-level group opens and loads its rows, and a group that "Expand all" opened can be closed.
