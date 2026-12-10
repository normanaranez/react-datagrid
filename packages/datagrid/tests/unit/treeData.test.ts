import {
  buildTree,
  defaultExpandedIds,
  descendantsOf,
  filterTree,
  countVisible,
  leafDescendantsOf,
  setTreeRowSelected,
  treeCheckState,
  type TreeModel,
} from '../../src/features/tree/treeData';
import type { SelectionState } from '../../src/types';

interface File {
  id: string;
  path: string[];
  size?: number;
}

const filler = (): File => ({ id: '', path: [] });
const pathSource = { kind: 'path' as const, getDataPath: (f: File) => f.path };

const files: File[] = [
  { id: 'docs', path: ['Documents'] },
  { id: 'cv', path: ['Documents', 'cv.pdf'], size: 10 },
  { id: 'tax', path: ['Documents', 'Taxes', '2025.pdf'], size: 30 },
  { id: 'cat', path: ['Pictures', 'cat.png'], size: 5 },
];

/** Labels of the tree, indented, for readable assertions. */
function outline(model: TreeModel<File>, roots = model.roots, children = model.children, depth = 0): string[] {
  return roots.flatMap((n) => [
    `${'  '.repeat(depth)}${model.pathLabel.get(n) ?? n.id}`,
    ...outline(model, children.get(n) ?? [], children, depth + 1),
  ]);
}

describe('buildTree with getDataPath', () => {
  it('nests rows by path and creates fillers for missing parents', () => {
    const model = buildTree(files, pathSource, filler);
    expect(outline(model)).toEqual(['Documents', '  cv.pdf', '  Taxes', '    2025.pdf', 'Pictures', '  cat.png']);
    const taxes = model.children.get(files[0]!)?.[1];
    expect(taxes && model.fillers.has(taxes)).toBe(true);
    expect(taxes && model.fillerIds.get(taxes)).toBe('filler:Documents/Taxes');
    expect(model.fillers.size).toBe(2); // Taxes and Pictures
  });

  it('replaces a filler when the real row arrives later', () => {
    const later: File[] = [
      { id: 'tax', path: ['Documents', 'Taxes', '2025.pdf'] },
      { id: 'taxes', path: ['Documents', 'Taxes'] },
      { id: 'docs', path: ['Documents'] },
    ];
    const model = buildTree(later, pathSource, filler);
    expect(model.fillers.size).toBe(0);
    expect(model.roots[0]?.id).toBe('docs');
    expect(model.children.get(model.roots[0]!)?.[0]?.id).toBe('taxes');
    expect(model.children.get(later[1]!)?.[0]?.id).toBe('tax');
    expect(model.depth.get(later[0]!)).toBe(2);
  });

  it('keeps rows with duplicate paths as siblings', () => {
    const model = buildTree(
      [
        { id: 'a', path: ['x'] },
        { id: 'b', path: ['x'] },
      ],
      pathSource,
      filler,
    );
    expect(model.roots.map((r) => r.id)).toEqual(['a', 'b']);
  });
});

interface Node {
  id: string;
  children?: Node[];
  managerId?: string | null;
}

describe('buildTree with getChildren / getParentId', () => {
  it('follows nested children', () => {
    const leaf: Node = { id: 'c' };
    const data: Node[] = [{ id: 'a', children: [{ id: 'b', children: [leaf] }] }];
    const model = buildTree(data, { kind: 'children', getChildren: (n: Node) => n.children }, () => ({ id: '' }));
    expect(model.all.map((n) => n.id)).toEqual(['a', 'b', 'c']);
    expect(model.depth.get(leaf)).toBe(2);
  });

  it('links rows by parent id, keeping data order among siblings', () => {
    const data: Node[] = [
      { id: 'ceo', managerId: null },
      { id: 'dev2', managerId: 'cto' },
      { id: 'cto', managerId: 'ceo' },
      { id: 'dev1', managerId: 'cto' },
    ];
    const model = buildTree(
      data,
      { kind: 'parentId', getParentId: (n: Node) => n.managerId, getRowId: (n: Node) => n.id },
      () => ({ id: '' }),
    );
    expect(model.all.map((n) => n.id)).toEqual(['ceo', 'cto', 'dev2', 'dev1']);
  });

  it('treats unknown parents and cycles as top-level rows', () => {
    const data: Node[] = [
      { id: 'orphan', managerId: 'nobody' },
      { id: 'a', managerId: 'b' },
      { id: 'b', managerId: 'a' },
    ];
    const model = buildTree(
      data,
      { kind: 'parentId', getParentId: (n: Node) => n.managerId, getRowId: (n: Node) => n.id },
      () => ({ id: '' }),
    );
    expect(model.roots.map((n) => n.id).sort()).toEqual(['a', 'b', 'orphan']);
    expect(model.all).toHaveLength(3);
  });
});

describe('descendants', () => {
  const model = buildTree(files, pathSource, filler);
  it('lists all descendants and leaf rows (fillers excluded)', () => {
    expect(descendantsOf(model, files[0]!).length).toBe(3);
    expect(leafDescendantsOf(model, files[0]!).map((f) => f.id)).toEqual(['cv', 'tax']);
  });
});

describe('filterTree', () => {
  const model = buildTree(files, pathSource, filler);
  const byLabel = (text: string) => (f: File) => (model.pathLabel.get(f) ?? '').toLowerCase().includes(text);

  it('keeps the ancestors of a matching row', () => {
    const v = filterTree(model, byLabel('2025'));
    expect(outline(model, v.roots, v.children)).toEqual(['Documents', '  Taxes', '    2025.pdf']);
  });

  it('counts every row left after filtering, at all levels', () => {
    expect(countVisible(filterTree(model, () => true))).toBe(model.all.length);
    expect(countVisible(filterTree(model, byLabel('2025')))).toBe(3);
    expect(countVisible(filterTree(model, () => false))).toBe(0);
  });

  it('shows all children of a matching parent by default', () => {
    const v = filterTree(model, byLabel('documents'));
    expect(outline(model, v.roots, v.children)).toEqual(['Documents', '  cv.pdf', '  Taxes', '    2025.pdf']);
  });

  it('hides non-matching children with excludeChildren', () => {
    const v = filterTree(model, byLabel('documents'), true);
    expect(outline(model, v.roots, v.children)).toEqual(['Documents']);
  });

  it('returns nothing when nothing matches', () => {
    expect(filterTree(model, () => false).roots).toEqual([]);
  });
});

describe('tree selection', () => {
  const model = buildTree(files, pathSource, filler);
  const idOf = (f: File) => model.fillerIds.get(f) ?? f.id;
  const none: SelectionState = { mode: 'some', selectedIds: [] };
  const docs = files[0]!;
  const taxes = model.children.get(docs)![1]!;

  it('selecting a parent selects its descendants', () => {
    const s = setTreeRowSelected(none, model, docs, true, idOf);
    expect(s.mode === 'some' && [...s.selectedIds].sort()).toEqual(['cv', 'docs', 'filler:Documents/Taxes', 'tax']);
    expect(treeCheckState(s, model, docs, idOf)).toBe('checked');
  });

  it('a parent is mixed when some of its rows are selected, checked when all are', () => {
    let s = setTreeRowSelected(none, model, files[1]!, true, idOf); // cv.pdf
    expect(treeCheckState(s, model, docs, idOf)).toBe('mixed');
    expect(treeCheckState(s, model, taxes, idOf)).toBe('unchecked');
    s = setTreeRowSelected(s, model, files[2]!, true, idOf); // 2025.pdf → Taxes complete → Documents complete
    expect(treeCheckState(s, model, taxes, idOf)).toBe('checked');
    expect(treeCheckState(s, model, docs, idOf)).toBe('checked');
  });

  it('deselecting a child deselects its ancestors', () => {
    let s = setTreeRowSelected(none, model, docs, true, idOf);
    s = setTreeRowSelected(s, model, files[2]!, false, idOf);
    expect(treeCheckState(s, model, docs, idOf)).toBe('mixed');
    expect(s.mode === 'some' && s.selectedIds.includes('docs')).toBe(false);
  });

  it('skips rows that cannot be selected', () => {
    const s = setTreeRowSelected(none, model, docs, true, idOf, (f) => f.id !== 'cv');
    expect(s.mode === 'some' && s.selectedIds.includes('cv')).toBe(false);
  });
});

describe('defaultExpandedIds', () => {
  const model = buildTree(files, pathSource, filler);
  const idOf = (f: File) => model.fillerIds.get(f) ?? f.id;
  it('opens the given number of levels', () => {
    expect(defaultExpandedIds(model, idOf, 0)).toEqual([]);
    expect(defaultExpandedIds(model, idOf, 1)).toEqual(['docs', 'filler:Pictures']);
    expect(defaultExpandedIds(model, idOf, -1)).toEqual(['docs', 'filler:Documents/Taxes', 'filler:Pictures']);
  });
  it('lets isOpen decide per row', () => {
    expect(defaultExpandedIds(model, idOf, 0, (f) => idOf(f) === 'filler:Pictures')).toEqual(['filler:Pictures']);
  });
});
