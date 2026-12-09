import {
  buildColumnTree,
  distributeResize,
  flattenTree,
  getLeafIds,
  getPinSide,
  getPinTargetLeafIds,
  getRootId,
  getSiblingIds,
  indexTree,
  moveColumn,
  normalizeOrder,
  orderTree,
  pinColumn,
  type ColumnNode,
  type MoveRules,
} from '../../src/core/columnTree';
import { col, groupedColumnLikes, groupedLeafOrder } from '../fixtures';

const tree = (): ColumnNode[] => buildColumnTree(groupedColumnLikes);
const ids = (nodes: ReadonlyArray<ColumnNode>) => nodes.map((n) => n.id);

describe('buildColumnTree', () => {
  it('builds nodes with parent ids, depths and children', () => {
    const t = tree();
    expect(ids(t)).toEqual(['name', 'details', 'joined']);
    const [name, , joined] = t;
    expect(name).toMatchObject({ id: 'name', parentId: null, depth: 0 });
    expect(name?.children.map((c) => [c.id, c.parentId, c.depth])).toEqual([
      ['firstName', 'name', 1],
      ['lastName', 'name', 1],
    ]);
    expect(joined?.children).toEqual([]);
  });

  it('handles an empty column list', () => {
    expect(buildColumnTree([])).toEqual([]);
  });

  it('handles three levels of nesting', () => {
    const t = buildColumnTree([col('a', [col('b', [col('c'), col('d')])])]);
    const c = indexTree(t).get('c');
    expect(c).toMatchObject({ parentId: 'b', depth: 2 });
    expect(getRootId(indexTree(t), 'c')).toBe('a');
  });
});

describe('getLeafIds / flattenTree / indexTree', () => {
  it('returns the node itself for a leaf', () => {
    const joined = tree()[2] as ColumnNode;
    expect(getLeafIds(joined)).toEqual(['joined']);
  });

  it('returns every descendant leaf, in order, for a group', () => {
    const name = tree()[0] as ColumnNode;
    expect(getLeafIds(name)).toEqual(['firstName', 'lastName']);
    const deep = buildColumnTree([col('a', [col('b', [col('c'), col('d')]), col('e')])]);
    expect(getLeafIds(deep[0] as ColumnNode)).toEqual(['c', 'd', 'e']);
  });

  it('flattens depth first, parents before children', () => {
    expect(ids(flattenTree(tree()))).toEqual(['name', 'firstName', 'lastName', 'details', 'age', 'city', 'joined']);
  });

  it('indexes every node by id', () => {
    const index = indexTree(tree());
    expect(index.size).toBe(7);
    expect(index.get('city')?.parentId).toBe('details');
  });

  it('getRootId returns the id itself for unknown ids and top-level columns', () => {
    const index = indexTree(tree());
    expect(getRootId(index, 'joined')).toBe('joined');
    expect(getRootId(index, 'lastName')).toBe('name');
    expect(getRootId(index, 'nope')).toBe('nope');
  });

  it('getSiblingIds returns the level of the node, or null for unknown ids', () => {
    const t = tree();
    expect(getSiblingIds(t, 'age')).toEqual(['age', 'city']);
    expect(getSiblingIds(t, 'details')).toEqual(['name', 'details', 'joined']);
    expect(getSiblingIds(t, 'nope')).toBeNull();
  });
});

describe('orderTree', () => {
  it('sorts each level by the first position of its leaves', () => {
    const ordered = orderTree(tree(), ['joined', 'city', 'age', 'lastName', 'firstName']);
    expect(ids(ordered)).toEqual(['joined', 'details', 'name']);
    expect(ids(ordered[1]?.children ?? [])).toEqual(['city', 'age']);
    expect(ids(ordered[2]?.children ?? [])).toEqual(['lastName', 'firstName']);
  });

  it('keeps columns missing from the order after known ones, in definition order', () => {
    const ordered = orderTree(tree(), ['joined']);
    expect(ids(ordered)).toEqual(['joined', 'name', 'details']);
    expect(ids(ordered[1]?.children ?? [])).toEqual(['firstName', 'lastName']);
  });

  it('returns definition order for an empty order', () => {
    expect(orderTree(tree(), []).flatMap(getLeafIds)).toEqual(groupedLeafOrder);
  });

  it('does not mutate the input tree', () => {
    const t = tree();
    const snapshot = JSON.stringify(t);
    orderTree(t, ['joined', 'city']);
    expect(JSON.stringify(t)).toBe(snapshot);
  });
});

describe('normalizeOrder', () => {
  it('keeps group leaves contiguous when the order interleaves groups', () => {
    expect(normalizeOrder(tree(), ['firstName', 'age', 'lastName', 'city', 'joined'])).toEqual([
      'firstName',
      'lastName',
      'age',
      'city',
      'joined',
    ]);
  });

  it('drops unknown ids and appends missing ones', () => {
    expect(normalizeOrder(tree(), ['ghost', 'joined', 'removed'])).toEqual([
      'joined',
      'firstName',
      'lastName',
      'age',
      'city',
    ]);
  });

  it('is idempotent', () => {
    const once = normalizeOrder(tree(), ['city', 'joined', 'lastName']);
    expect(normalizeOrder(tree(), once)).toEqual(once);
  });
});

describe('moveColumn', () => {
  const t = tree();
  const order = groupedLeafOrder;

  it('moves a top-level group as a unit', () => {
    expect(moveColumn(t, order, 'name', 'joined')).toEqual(['age', 'city', 'joined', 'firstName', 'lastName']);
  });

  it('moves a leaf to the left of a top-level group', () => {
    expect(moveColumn(t, order, 'joined', 'name')).toEqual(['joined', 'firstName', 'lastName', 'age', 'city']);
  });

  it('moves a child among its siblings', () => {
    expect(moveColumn(t, order, 'firstName', 'lastName')).toEqual(['lastName', 'firstName', 'age', 'city', 'joined']);
    expect(moveColumn(t, order, 'city', 'age')).toEqual(['firstName', 'lastName', 'city', 'age', 'joined']);
  });

  it('moves relative to the current order, not the definition order', () => {
    const current = ['joined', 'city', 'age', 'firstName', 'lastName'];
    expect(moveColumn(t, current, 'joined', 'name')).toEqual(['city', 'age', 'firstName', 'lastName', 'joined']);
  });

  it('refuses to move across parents', () => {
    expect(moveColumn(t, order, 'firstName', 'age')).toBeNull();
    expect(moveColumn(t, order, 'firstName', 'joined')).toBeNull();
    expect(moveColumn(t, order, 'name', 'age')).toBeNull();
  });

  it('returns null for no-op and unknown ids', () => {
    expect(moveColumn(t, order, 'joined', 'joined')).toBeNull();
    expect(moveColumn(t, order, 'ghost', 'joined')).toBeNull();
    expect(moveColumn(t, order, 'joined', 'ghost')).toBeNull();
  });

  it('refuses to move a column that cannot move', () => {
    const rules: MoveRules = { canMove: (id) => id !== 'joined' };
    expect(moveColumn(t, order, 'joined', 'name', rules)).toBeNull();
    expect(moveColumn(t, order, 'name', 'details', rules)).toEqual(['age', 'city', 'firstName', 'lastName', 'joined']);
  });

  it('refuses to drop onto a locked column', () => {
    const rules: MoveRules = { isLocked: (id) => id === 'name' };
    expect(moveColumn(t, order, 'joined', 'name', rules)).toBeNull();
  });

  it('refuses to jump over a locked column in either direction', () => {
    const rules: MoveRules = { isLocked: (id) => id === 'details' };
    expect(moveColumn(t, order, 'name', 'joined', rules)).toBeNull();
    expect(moveColumn(t, order, 'joined', 'name', rules)).toBeNull();
  });

  it('allows moves that do not cross a locked column', () => {
    const t4 = buildColumnTree([col('a'), col('b'), col('c'), col('locked')]);
    const rules: MoveRules = { isLocked: (id) => id === 'locked' };
    expect(moveColumn(t4, ['a', 'b', 'c', 'locked'], 'a', 'c', rules)).toEqual(['b', 'c', 'a', 'locked']);
    expect(moveColumn(t4, ['a', 'b', 'c', 'locked'], 'c', 'a', rules)).toEqual(['c', 'a', 'b', 'locked']);
  });

  it('a locked column cannot itself be moved when canMove reflects lockPosition (as the grid wires it)', () => {
    const locked = new Set(['joined']);
    const rules: MoveRules = { canMove: (id) => !locked.has(id), isLocked: (id) => locked.has(id) };
    expect(moveColumn(t, order, 'joined', 'details', rules)).toBeNull();
  });

  it('applies the lock rule among siblings inside a group', () => {
    const t3 = buildColumnTree([col('g', [col('x'), col('y'), col('z')])]);
    const rules: MoveRules = { isLocked: (id) => id === 'y' };
    expect(moveColumn(t3, ['x', 'y', 'z'], 'x', 'z', rules)).toBeNull();
    expect(moveColumn(t3, ['x', 'y', 'z'], 'z', 'x', rules)).toBeNull();
  });

  it('moves a nested sub-group as a unit and keeps the rest intact', () => {
    const deep = buildColumnTree([col('g', [col('s1', [col('a'), col('b')]), col('s2', [col('c'), col('d')])]), col('e')]);
    expect(moveColumn(deep, ['a', 'b', 'c', 'd', 'e'], 's1', 's2')).toEqual(['c', 'd', 'a', 'b', 'e']);
  });

  it('normalizes a non-contiguous order before moving', () => {
    expect(moveColumn(t, ['firstName', 'age', 'lastName', 'city', 'joined'], 'joined', 'details')).toEqual([
      'firstName',
      'lastName',
      'joined',
      'age',
      'city',
    ]);
  });
});

describe('getPinTargetLeafIds', () => {
  it('returns the whole top-level group for a child', () => {
    expect(getPinTargetLeafIds(tree(), 'lastName')).toEqual(['firstName', 'lastName']);
  });

  it('returns the group leaves for the group itself', () => {
    expect(getPinTargetLeafIds(tree(), 'details')).toEqual(['age', 'city']);
  });

  it('returns the column for a top-level leaf and for unknown ids', () => {
    expect(getPinTargetLeafIds(tree(), 'joined')).toEqual(['joined']);
    expect(getPinTargetLeafIds(tree(), 'ghost')).toEqual(['ghost']);
  });

  it('uses the top-level root for deeply nested columns', () => {
    const deep = buildColumnTree([col('g', [col('s', [col('a'), col('b')]), col('c')])]);
    expect(getPinTargetLeafIds(deep, 'a')).toEqual(['a', 'b', 'c']);
  });
});

describe('pinColumn', () => {
  const t = tree();
  const none = { left: [], right: [] };

  it('pins the whole top-level group of a child', () => {
    expect(pinColumn(t, groupedLeafOrder, none, 'lastName', 'left')).toEqual({ left: ['firstName', 'lastName'], right: [] });
  });

  it('keeps pinned lists in column order', () => {
    const afterJoined = pinColumn(t, groupedLeafOrder, none, 'joined', 'left');
    expect(pinColumn(t, groupedLeafOrder, afterJoined, 'age', 'left')).toEqual({
      left: ['age', 'city', 'joined'],
      right: [],
    });
  });

  it('moves a group from one side to the other', () => {
    const left = pinColumn(t, groupedLeafOrder, none, 'details', 'left');
    expect(pinColumn(t, groupedLeafOrder, left, 'city', 'right')).toEqual({ left: [], right: ['age', 'city'] });
  });

  it('unpins with false and leaves other pinned columns alone', () => {
    const pinning = { left: ['firstName', 'lastName'], right: ['joined'] };
    expect(pinColumn(t, groupedLeafOrder, pinning, 'firstName', false)).toEqual({ left: [], right: ['joined'] });
  });

  it('does not duplicate when pinning an already pinned group to the same side', () => {
    const pinning = { left: ['firstName', 'lastName'], right: [] };
    expect(pinColumn(t, groupedLeafOrder, pinning, 'name', 'left')).toEqual(pinning);
  });

  it('does not mutate the input pinning', () => {
    const pinning = { left: ['joined'], right: [] };
    pinColumn(t, groupedLeafOrder, pinning, 'name', 'left');
    expect(pinning).toEqual({ left: ['joined'], right: [] });
  });
});

describe('getPinSide', () => {
  it('returns the side when every leaf is pinned there', () => {
    expect(getPinSide({ left: ['a', 'b'], right: [] }, ['a', 'b'])).toBe('left');
    expect(getPinSide({ left: [], right: ['a', 'b', 'c'] }, ['a', 'b'])).toBe('right');
  });

  it('returns false when leaves are partly pinned, split, or unpinned', () => {
    expect(getPinSide({ left: ['a'], right: [] }, ['a', 'b'])).toBe(false);
    expect(getPinSide({ left: ['a'], right: ['b'] }, ['a', 'b'])).toBe(false);
    expect(getPinSide({ left: [], right: [] }, ['a'])).toBe(false);
  });

  it('returns false for an empty leaf list', () => {
    expect(getPinSide({ left: ['a'], right: ['b'] }, [])).toBe(false);
  });
});

describe('distributeResize', () => {
  const sum = (r: Record<string, number>) => Object.values(r).reduce((a, b) => a + b, 0);

  it('splits the delta in proportion to current widths', () => {
    expect(distributeResize([{ id: 'a', size: 100 }, { id: 'b', size: 300 }], 40)).toEqual({ a: 110, b: 330 });
  });

  it('shrinks proportionally', () => {
    expect(distributeResize([{ id: 'a', size: 100 }, { id: 'b', size: 300 }], -40)).toEqual({ a: 90, b: 270 });
  });

  it('returns current widths for a zero delta', () => {
    expect(distributeResize([{ id: 'a', size: 120 }, { id: 'b', size: 80 }], 0)).toEqual({ a: 120, b: 80 });
  });

  it('clamps to minSize (default 20) and maxSize', () => {
    expect(distributeResize([{ id: 'a', size: 30 }], -100)).toEqual({ a: 20 });
    expect(distributeResize([{ id: 'a', size: 100, minSize: 60 }], -80)).toEqual({ a: 60 });
    expect(distributeResize([{ id: 'a', size: 100, maxSize: 150 }], 200)).toEqual({ a: 150 });
  });

  it('returns an empty object for no children', () => {
    expect(distributeResize([], 50)).toEqual({});
  });

  it('preserves the total delta when the split divides evenly', () => {
    const before = 100 + 300;
    expect(sum(distributeResize([{ id: 'a', size: 100 }, { id: 'b', size: 300 }], 40))).toBe(before + 40);
  });

  // Regression (fixed): each share is rounded independently, so the rounding error is lost.
  // 3 × 100px + 100px → each gets 133.33 → rounded to 133 → total 399, not 400.
  it('preserves the total delta when shares need rounding', () => {
    const out = distributeResize(
      [
        { id: 'a', size: 100 },
        { id: 'b', size: 100 },
        { id: 'c', size: 100 },
      ],
      100,
    );
    expect(sum(out)).toBe(400);
  });

  // Regression (fixed): when one child is clamped to its minSize, the part of the delta it
  // could not absorb is dropped instead of being given to the other children.
  // a=100, b=40 (min 40), delta -70 → a=50, b=40 → total 90, expected 70.
  it('redistributes the delta a clamped child cannot absorb', () => {
    const out = distributeResize(
      [
        { id: 'a', size: 100 },
        { id: 'b', size: 40, minSize: 40 },
      ],
      -70,
    );
    expect(out.b).toBe(40);
    expect(sum(out)).toBe(70);
  });
});
