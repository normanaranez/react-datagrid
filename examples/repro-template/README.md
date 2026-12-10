# DataGrid reproduction template

The smallest possible app that renders a `DataGrid` from `@normanaranez/react-datagrid`.
Use it to build a **minimal reproduction** for a bug report — issues without one
are labelled `needs-repro` and closed after 14 days.

## Option A: StackBlitz (no install)

1. Open <https://stackblitz.com/github/normanaranez/react-datagrid/tree/master/examples/repro-template>.
2. In `package.json`, replace `"workspace:*"` for `@normanaranez/react-datagrid` with the
   version you are using (e.g. `"^0.3.1"`) — `workspace:` only works inside this
   monorepo. StackBlitz reinstalls automatically.
3. Edit `src/App.tsx` until it shows the bug.
4. Click **Fork**, then **Share**, and paste the link into the issue.

CodeSandbox works the same way: import the folder from GitHub, then apply step 2.

## Option B: locally, inside the monorepo

Useful when you're also trying to fix the bug, because the template uses your
local build of the library:

```sh
pnpm install
pnpm --filter @normanaranez/react-datagrid build   # the template imports the built package
pnpm --filter repro-template dev
```

Re-run the library build (or `vite build --watch` in `packages/datagrid`) after
changing library source.

To share it, copy the folder into a new GitHub repository (applying step 2 from
Option A) and link the repo in the issue.

## Tips for a good reproduction

- Keep only the props, columns and rows needed to trigger the bug.
- Hard-code data. Replace API calls with a small inline array or a fake `fetchPage`.
- Put the steps to reproduce in the `<p>` at the top of `App.tsx` as well as in the issue.
- Mention the browser, and whether it happens in light/dark mode, RTL, or a specific theme.
