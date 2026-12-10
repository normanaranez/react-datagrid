/**
 * Tree data: turns flat or nested rows into a parent/child model, filters it
 * the way AG Grid does, and keeps parent selections in step with children.
 * Pure functions; the React side lives in useTreeData.
 */
import { isRowSelected, setRowsSelected } from '../selection/useRowSelection';
import type { SelectionState } from '../../types';

/** Id of the automatic tree column. Use it in `initialConfig` to pin or size it. */
export const TREE_COLUMN_ID = 'dg-tree';

export type TreeSource<TData> =
  | { kind: 'path'; getDataPath: (row: TData) => readonly string[] }
  | { kind: 'children'; getChildren: (row: TData) => readonly TData[] | null | undefined }
  | { kind: 'parentId'; getParentId: (row: TData) => string | null | undefined; getRowId: (row: TData, index: number) => string };

export interface TreeModel<TData> {
  /** Top-level rows, in data order. */
  roots: TData[];
  children: Map<TData, TData[]>;
  parent: Map<TData, TData | null>;
  depth: Map<TData, number>;
  /** With `getDataPath`: each node's last path segment. */
  pathLabel: Map<TData, string>;
  /** Parents created for path segments that have no row of their own. */
  fillers: Set<TData>;
  fillerIds: Map<TData, string>;
  /** Every node, depth-first. */
  all: TData[];
}

function emptyModel<TData>(): TreeModel<TData> {
  return {
    roots: [],
    children: new Map(),
    parent: new Map(),
    depth: new Map(),
    pathLabel: new Map(),
    fillers: new Set(),
    fillerIds: new Map(),
    all: [],
  };
}

/** Fills in `depth`, `parent` and `all` by walking from the roots (cycle-safe). */
function finish<TData>(model: TreeModel<TData>): TreeModel<TData> {
  const seen = new Set<TData>();
  const walk = (node: TData, parent: TData | null, depth: number) => {
    if (seen.has(node)) return;
    seen.add(node);
    model.parent.set(node, parent);
    model.depth.set(node, depth);
    model.all.push(node);
    for (const child of model.children.get(node) ?? []) walk(child, node, depth + 1);
  };
  for (const root of model.roots) walk(root, null, 0);
  return model;
}

/**
 * Builds the tree. `makeFiller` creates the stand-in object for a path segment
 * that has no row (AG Grid's "filler groups").
 */
export function buildTree<TData>(data: readonly TData[], source: TreeSource<TData>, makeFiller: () => TData): TreeModel<TData> {
  const model = emptyModel<TData>();
  const addChild = (parent: TData | null, node: TData) => {
    if (parent === null) model.roots.push(node);
    else {
      const list = model.children.get(parent);
      if (list) list.push(node);
      else model.children.set(parent, [node]);
    }
  };

  if (source.kind === 'children') {
    const seen = new Set<TData>();
    const visit = (row: TData) => {
      if (seen.has(row)) return;
      seen.add(row);
      const kids = (source.getChildren(row) ?? []).filter((k) => !seen.has(k));
      if (kids.length) model.children.set(row, [...kids]);
      kids.forEach(visit);
    };
    for (const row of data) {
      model.roots.push(row);
      visit(row);
    }
    return finish(model);
  }

  if (source.kind === 'parentId') {
    const byId = new Map<string, TData>();
    data.forEach((row, i) => byId.set(source.getRowId(row, i), row));
    for (const row of data) {
      const pid = source.getParentId(row);
      const parent = pid === null || pid === undefined ? undefined : byId.get(pid);
      addChild(parent === undefined || parent === row ? null : parent, row);
    }
    finish(model);
    // Rows caught in a parent cycle are unreachable from the roots: show them as roots.
    const reached = new Set(model.all);
    const orphans = data.filter((row) => !reached.has(row));
    if (orphans.length) {
      for (const row of orphans) {
        const p = data.find((d) => model.children.get(d)?.includes(row));
        if (p) model.children.set(p, (model.children.get(p) ?? []).filter((c) => c !== row));
      }
      model.roots.push(...orphans);
      model.all = [];
      model.parent.clear();
      model.depth.clear();
      finish(model);
    }
    return model;
  }

  // Path-based: one node per distinct path prefix.
  const nodeAt = new Map<string, TData>();
  const keyOf = (path: readonly string[]) => JSON.stringify(path);
  const replace = (list: TData[], from: TData, to: TData) => {
    const i = list.indexOf(from);
    if (i >= 0) list[i] = to;
  };
  for (const row of data) {
    const path = source.getDataPath(row);
    let parent: TData | null = null;
    for (let i = 0; i < path.length; i++) {
      const prefix = path.slice(0, i + 1);
      const key = keyOf(prefix);
      const label = prefix[i] ?? '';
      const existing = nodeAt.get(key);
      const isLast = i === path.length - 1;
      if (isLast) {
        if (existing && model.fillers.has(existing)) {
          // A real row for a path that so far only had a filler: take its place.
          replace(parent === null ? model.roots : (model.children.get(parent) ?? []), existing, row);
          const kids = model.children.get(existing);
          if (kids) {
            model.children.set(row, kids);
            model.children.delete(existing);
          }
          model.fillers.delete(existing);
          model.fillerIds.delete(existing);
          model.pathLabel.delete(existing);
        } else {
          // Duplicate paths become siblings rather than being dropped.
          addChild(parent, row);
        }
        nodeAt.set(key, row);
        model.pathLabel.set(row, label);
      } else if (existing) {
        parent = existing;
        continue;
      } else {
        const filler = makeFiller();
        model.fillers.add(filler);
        model.fillerIds.set(filler, `filler:${prefix.join('/')}`);
        model.pathLabel.set(filler, label);
        addChild(parent, filler);
        nodeAt.set(key, filler);
        parent = filler;
        continue;
      }
    }
    if (path.length === 0) {
      model.roots.push(row);
      model.pathLabel.set(row, '');
    }
  }
  return finish(model);
}

/** All descendants of `node`, depth-first. */
export function descendantsOf<TData>(model: TreeModel<TData>, node: TData): TData[] {
  const out: TData[] = [];
  const walk = (n: TData) => {
    for (const child of model.children.get(n) ?? []) {
      out.push(child);
      walk(child);
    }
  };
  walk(node);
  return out;
}

/** Descendants without children of their own (fillers excluded). */
export function leafDescendantsOf<TData>(model: TreeModel<TData>, node: TData): TData[] {
  return descendantsOf(model, node).filter((n) => !(model.children.get(n)?.length) && !model.fillers.has(n));
}

export interface VisibleTree<TData> {
  roots: TData[];
  children: Map<TData, TData[]>;
}

/**
 * Filters the tree like AG Grid: a row is shown when it matches or when one of
 * its descendants matches (so matches keep their context). A matching parent
 * also shows all of its children, unless `excludeChildren` is true.
 */
export function filterTree<TData>(
  model: TreeModel<TData>,
  matches: (row: TData) => boolean,
  excludeChildren = false,
): VisibleTree<TData> {
  const children = new Map<TData, TData[]>();
  const showAll = (node: TData) => {
    const kids = model.children.get(node) ?? [];
    children.set(node, kids);
    kids.forEach(showAll);
  };
  const visit = (node: TData): boolean => {
    if (!excludeChildren && matches(node)) {
      showAll(node);
      return true;
    }
    const kept = (model.children.get(node) ?? []).filter(visit);
    children.set(node, kept);
    return kept.length > 0 || (excludeChildren && matches(node));
  };
  return { roots: model.roots.filter(visit), children };
}

/** Number of rows left in a filtered tree, at every level, expanded or not. */
export function countVisible<TData>(visible: VisibleTree<TData>): number {
  let count = 0;
  const stack = [...visible.roots];
  while (stack.length) {
    const node = stack.pop()!;
    count++;
    const kids = visible.children.get(node);
    if (kids) stack.push(...kids);
  }
  return count;
}

/**
 * Selects or deselects a row with all its descendants, then updates its
 * ancestors: a parent is selected exactly when all its children are.
 */
export function setTreeRowSelected<TData>(
  state: SelectionState,
  model: TreeModel<TData>,
  node: TData,
  value: boolean,
  idOf: (row: TData) => string,
  isSelectable: (row: TData) => boolean = () => true,
): SelectionState {
  const ids = [node, ...descendantsOf(model, node)].filter(isSelectable).map(idOf);
  let next = setRowsSelected(state, ids, value);
  for (let p = model.parent.get(node) ?? null; p !== null; p = model.parent.get(p) ?? null) {
    const kids = (model.children.get(p) ?? []).filter(isSelectable);
    if (!kids.length || !isSelectable(p)) continue;
    const all = kids.every((k) => isRowSelected(next, idOf(k)));
    next = setRowsSelected(next, [idOf(p)], all);
  }
  return next;
}

/** Checkbox state for a row: a parent is mixed when only some of its rows are selected. */
export function treeCheckState<TData>(
  state: SelectionState,
  model: TreeModel<TData>,
  node: TData,
  idOf: (row: TData) => string,
  isSelectable: (row: TData) => boolean = () => true,
): 'checked' | 'mixed' | 'unchecked' {
  const group = [node, ...descendantsOf(model, node)].filter(isSelectable);
  if (!group.length) return 'unchecked';
  const selected = group.filter((n) => isRowSelected(state, idOf(n))).length;
  return selected === 0 ? 'unchecked' : selected === group.length ? 'checked' : 'mixed';
}

/** Initial expanded rows: `levels` deep (-1 = all), or by `isOpen`. */
export function defaultExpandedIds<TData>(
  model: TreeModel<TData>,
  idOf: (row: TData) => string,
  levels: number,
  isOpen?: (row: TData, depth: number) => boolean,
): string[] {
  const ids: string[] = [];
  for (const node of model.all) {
    if (!model.children.get(node)?.length) continue;
    const depth = model.depth.get(node) ?? 0;
    const open = isOpen ? isOpen(node, depth) : levels < 0 || depth < levels;
    if (open) ids.push(idOf(node));
  }
  return ids;
}
