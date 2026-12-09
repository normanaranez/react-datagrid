/**
 * Pure helpers for the column hierarchy. The grid keeps `columnOrder` as an
 * ordered list of leaf column ids (what TanStack Table expects); these helpers
 * keep every group's leaves contiguous and enforce the move rules:
 *
 * - a column only moves among its siblings (same parent), never across parents;
 * - moving a group moves all of its descendants;
 * - pinning applies to whole top-level groups.
 */

export interface ColumnNode {
  id: string;
  parentId: string | null;
  depth: number;
  children: ColumnNode[];
}

/** Minimal shape of a TanStack column needed to build the tree. */
export interface ColumnLike {
  id: string;
  depth: number;
  columns: ReadonlyArray<ColumnLike>;
}

export function buildColumnTree(columns: ReadonlyArray<ColumnLike>, parentId: string | null = null): ColumnNode[] {
  return columns.map((c) => ({
    id: c.id,
    parentId,
    depth: c.depth,
    children: buildColumnTree(c.columns, c.id),
  }));
}

export function getLeafIds(node: ColumnNode): string[] {
  if (node.children.length === 0) return [node.id];
  return node.children.flatMap(getLeafIds);
}

export function flattenTree(nodes: ReadonlyArray<ColumnNode>): ColumnNode[] {
  return nodes.flatMap((n) => [n, ...flattenTree(n.children)]);
}

export function indexTree(nodes: ReadonlyArray<ColumnNode>): Map<string, ColumnNode> {
  return new Map(flattenTree(nodes).map((n) => [n.id, n]));
}

/** Sorts each sibling list by the first position of its leaves in `order`. */
export function orderTree(nodes: ReadonlyArray<ColumnNode>, order: ReadonlyArray<string>): ColumnNode[] {
  const position = new Map(order.map((id, i) => [id, i]));
  const rank = (node: ColumnNode, fallback: number): number => {
    let min = Number.POSITIVE_INFINITY;
    for (const leaf of getLeafIds(node)) {
      const p = position.get(leaf);
      if (p !== undefined && p < min) min = p;
    }
    // Columns missing from `order` keep their definition position, after known ones.
    return min === Number.POSITIVE_INFINITY ? order.length + fallback : min;
  };
  const sortLevel = (level: ReadonlyArray<ColumnNode>): ColumnNode[] =>
    level
      .map((n, i) => ({ n, r: rank(n, i) }))
      .sort((a, b) => a.r - b.r)
      .map(({ n }) => ({ ...n, children: sortLevel(n.children) }));
  return sortLevel(nodes);
}

/** Leaf order with every group contiguous. Unknown ids in `order` are dropped. */
export function normalizeOrder(nodes: ReadonlyArray<ColumnNode>, order: ReadonlyArray<string>): string[] {
  return orderTree(nodes, order).flatMap(getLeafIds);
}

export function getRootId(index: Map<string, ColumnNode>, id: string): string {
  let node = index.get(id);
  while (node?.parentId) node = index.get(node.parentId);
  return node?.id ?? id;
}

export function getSiblingIds(ordered: ReadonlyArray<ColumnNode>, id: string): string[] | null {
  const index = indexTree(ordered);
  const node = index.get(id);
  if (!node) return null;
  const level = node.parentId ? index.get(node.parentId)?.children ?? [] : ordered;
  return level.map((n) => n.id);
}

export interface MoveRules {
  /** Returns false for columns that cannot be moved (`movable: false` or `lockPosition`). */
  canMove?: (id: string) => boolean;
  /** Returns true for columns others may not be dropped onto (`lockPosition`). */
  isLocked?: (id: string) => boolean;
}

/**
 * Moves `activeId` to the position of `overId`. Returns the new leaf order, or
 * `null` when the move breaks a rule (different parents, locked or unmovable).
 */
export function moveColumn(
  nodes: ReadonlyArray<ColumnNode>,
  order: ReadonlyArray<string>,
  activeId: string,
  overId: string,
  rules: MoveRules = {},
): string[] | null {
  if (activeId === overId) return null;
  const ordered = orderTree(nodes, order);
  const index = indexTree(ordered);
  const active = index.get(activeId);
  const over = index.get(overId);
  if (!active || !over) return null;
  if (active.parentId !== over.parentId) return null;
  if (rules.canMove && !rules.canMove(activeId)) return null;
  if (rules.isLocked?.(overId)) return null;

  const siblings = active.parentId ? (index.get(active.parentId)?.children ?? []) : ordered;
  const from = siblings.findIndex((n) => n.id === activeId);
  const to = siblings.findIndex((n) => n.id === overId);
  // A locked column between the two positions blocks the move.
  const [lo, hi] = from < to ? [from + 1, to] : [to, from - 1];
  for (let i = lo; i <= hi; i++) {
    const s = siblings[i];
    if (s && s.id !== overId && rules.isLocked?.(s.id)) return null;
  }

  const moved = [...siblings];
  const [item] = moved.splice(from, 1);
  if (!item) return null;
  moved.splice(to, 0, item);

  const replaceLevel = (level: ReadonlyArray<ColumnNode>): ColumnNode[] => {
    if (level === siblings) return moved;
    return level.map((n) => ({ ...n, children: n.children === siblings ? moved : replaceLevel(n.children) }));
  };
  return replaceLevel(ordered).flatMap(getLeafIds);
}

/** All leaf ids a pin action applies to: the whole top-level group of `id`. */
export function getPinTargetLeafIds(nodes: ReadonlyArray<ColumnNode>, id: string): string[] {
  const index = indexTree(nodes);
  const root = index.get(getRootId(index, id));
  return root ? getLeafIds(root) : [id];
}

export type PinState = { left: string[]; right: string[] };

/**
 * Pins (or unpins with `false`) the top-level group containing `id`. Pinned
 * lists keep the current column order.
 */
export function pinColumn(
  nodes: ReadonlyArray<ColumnNode>,
  order: ReadonlyArray<string>,
  pinning: PinState,
  id: string,
  side: 'left' | 'right' | false,
): PinState {
  const targets = new Set(getPinTargetLeafIds(nodes, id));
  const left = pinning.left.filter((c) => !targets.has(c));
  const right = pinning.right.filter((c) => !targets.has(c));
  const leafOrder = normalizeOrder(nodes, order);
  const sortByOrder = (ids: string[]) => {
    const pos = new Map(leafOrder.map((c, i) => [c, i]));
    return ids.sort((a, b) => (pos.get(a) ?? 0) - (pos.get(b) ?? 0));
  };
  if (side === 'left') return { left: sortByOrder([...left, ...targets]), right };
  if (side === 'right') return { left, right: sortByOrder([...right, ...targets]) };
  return { left, right };
}

/** Which pin zone a column's group is in. */
export function getPinSide(pinning: PinState, leafIds: ReadonlyArray<string>): 'left' | 'right' | false {
  if (leafIds.length && leafIds.every((id) => pinning.left.includes(id))) return 'left';
  if (leafIds.length && leafIds.every((id) => pinning.right.includes(id))) return 'right';
  return false;
}

/**
 * Splits `delta` pixels among visible children in proportion to their current
 * widths, honouring min/max. Returns the new widths by id.
 */
export function distributeResize(
  children: ReadonlyArray<{ id: string; size: number; minSize?: number; maxSize?: number }>,
  delta: number,
): Record<string, number> {
  const min = (c: (typeof children)[number]) => c.minSize ?? 20;
  const max = (c: (typeof children)[number]) => c.maxSize ?? Number.POSITIVE_INFINITY;
  const sizes = new Map(children.map((c) => [c.id, c.size]));
  // Split proportionally; whatever a clamped child can't take goes to the rest.
  let remaining = delta;
  let free = children.slice();
  while (Math.abs(remaining) > 1e-9 && free.length > 0) {
    const total = free.reduce((s, c) => s + (sizes.get(c.id) ?? 0), 0) || free.length;
    let used = 0;
    const stillFree: typeof free = [];
    for (const c of free) {
      const current = sizes.get(c.id) ?? 0;
      const share = (remaining * (total === free.length && current === 0 ? 1 : current)) / total;
      const next = Math.min(max(c), Math.max(min(c), current + share));
      used += next - current;
      sizes.set(c.id, next);
      if (next > min(c) && next < max(c)) stillFree.push(c);
    }
    remaining -= used;
    if (stillFree.length === free.length && Math.abs(used) < 1e-9) break;
    free = stillFree;
  }
  // Round to whole pixels with the largest-remainder method, so the total is exact.
  const exact = children.map((c) => sizes.get(c.id) ?? c.size);
  const target = Math.round(exact.reduce((a, b) => a + b, 0));
  const floored = exact.map(Math.floor);
  let left = target - floored.reduce((a, b) => a + b, 0);
  const order = exact.map((v, i) => ({ i, frac: v - Math.floor(v) })).sort((a, b) => b.frac - a.frac);
  for (const { i } of order) {
    if (left <= 0) break;
    floored[i] = (floored[i] ?? 0) + 1;
    left--;
  }
  const out: Record<string, number> = {};
  children.forEach((c, i) => (out[c.id] = floored[i] ?? c.size));
  return out;
}
