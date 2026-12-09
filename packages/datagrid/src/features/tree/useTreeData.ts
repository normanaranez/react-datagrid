'use client';
import { useEffect, useLayoutEffect, useMemo, useRef, type Dispatch, type SetStateAction } from 'react';
import type { ExpandedState, RowData } from '@tanstack/react-table';
import type { FilterItem, GridColumnDef, TreeDataOptions } from '../../types';
import type { GridLocale } from '../i18n/locales/en';
import { asShape, resolveColumnId, type ColumnDefShape } from '../../core/columns';
import { isColumnFilterValue, matchFilter, matchGlobal } from '../filter/filterFns';
import { buildTree, defaultExpandedIds, filterTree, type TreeModel, type TreeSource, type VisibleTree } from './treeData';
import { createTreeColumn, wrapColumnsForTree, type TreeRef } from './treeColumns';

const useIsomorphicLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

type TreeKind = 'path' | 'children' | 'parentId';

function kindOf<TData extends RowData>(tree: TreeDataOptions<TData> | undefined): TreeKind | null {
  if (!tree) return null;
  if (typeof tree.getDataPath === 'function') return 'path';
  if (typeof tree.getChildren === 'function') return 'children';
  if (typeof tree.getParentId === 'function') return 'parentId';
  return null;
}

/**
 * Step 1 (before the column model is built): adds the tree column and wraps the
 * other columns' accessors. Returns the columns to use and the shared tree ref.
 */
export function useTreeColumns<TData extends RowData>(
  columns: ReadonlyArray<GridColumnDef<TData>>,
  treeData: TreeDataOptions<TData> | undefined,
  locale: GridLocale,
) {
  const kind = kindOf(treeData);
  const optionsRef = useRef(treeData);
  optionsRef.current = treeData;
  const treeRef = useRef<TreeModel<TData> | null>(null) as TreeRef<TData>;
  const header = treeData?.column?.header ?? locale.treeColumn;

  const treeColumns = useMemo(() => {
    if (!kind) return columns;
    const labelOf = (row: TData): string => {
      const model = treeRef.current;
      if (model?.fillers.has(row)) return model.pathLabel.get(row) ?? '';
      const getLabel = optionsRef.current?.getLabel;
      if (getLabel) return getLabel(row);
      return model?.pathLabel.get(row) ?? '';
    };
    return [
      createTreeColumn<TData>(() => optionsRef.current?.column, header, labelOf, treeRef),
      ...wrapColumnsForTree(columns, treeRef),
    ];
  }, [columns, kind, header, treeRef]);

  return { columns: treeColumns, kind, treeRef, optionsRef };
}

export interface TreeState<TData> {
  model: TreeModel<TData>;
  visible: VisibleTree<TData>;
  /** Row id of any node, including filler rows. */
  idOf: (row: TData) => string;
  nodeById: Map<string, TData>;
  allIds: string[];
}

/**
 * Step 2 (once the rows are known): builds the tree, filters it on the client,
 * assigns ids and opens the default-expanded rows.
 */
export function useTreeModel<TData extends RowData>(params: {
  kind: TreeKind | null;
  data: readonly TData[];
  optionsRef: { current: TreeDataOptions<TData> | undefined };
  treeRef: TreeRef<TData>;
  getRowId: (row: TData, index: number) => string;
  columns: ReadonlyArray<GridColumnDef<TData>>;
  /** Filter on the client (false when the server filters). */
  clientFiltering: boolean;
  columnFilters: FilterItem[];
  globalFilter: string;
  setExpanded: Dispatch<SetStateAction<ExpandedState>>;
}): TreeState<TData> | null {
  const { kind, data, optionsRef, treeRef, columns, clientFiltering, columnFilters, globalFilter, setExpanded } = params;
  const getRowIdRef = useRef(params.getRowId);
  getRowIdRef.current = params.getRowId;

  const model = useMemo(() => {
    if (!kind) return null;
    const opts = optionsRef.current;
    let source: TreeSource<TData>;
    if (kind === 'path' && opts?.getDataPath) {
      const get = opts.getDataPath;
      source = { kind: 'path', getDataPath: (row) => get(row) };
    } else if (kind === 'children' && opts?.getChildren) {
      const get = opts.getChildren;
      source = { kind: 'children', getChildren: (row) => get(row) };
    } else if (kind === 'parentId' && opts?.getParentId) {
      const get = opts.getParentId;
      source = { kind: 'parentId', getParentId: (row) => get(row), getRowId: (row, i) => getRowIdRef.current(row, i) };
    } else return null;
    return buildTree(data, source, () => Object.freeze({}) as TData);
  }, [kind, data, optionsRef]);
  treeRef.current = model;

  // Ids: fillers get a path-based id; real rows use getRowId with their index among siblings.
  const ids = useMemo(() => {
    const map = new Map<TData, string>();
    const byId = new Map<string, TData>();
    if (!model) return { map, byId, all: [] as string[] };
    const assign = (list: readonly TData[]) =>
      list.forEach((node, i) => {
        const id = model.fillerIds.get(node) ?? getRowIdRef.current(node, i);
        map.set(node, id);
        byId.set(id, node);
        assign(model.children.get(node) ?? []);
      });
    assign(model.roots);
    return { map, byId, all: model.all.map((n) => map.get(n) ?? '') };
  }, [model]);

  // Getters for client-side filtering: every leaf column with an accessor.
  const getters = useMemo(() => {
    const out: { id: string; get: (row: TData) => unknown; global: boolean }[] = [];
    const walk = (defs: ReadonlyArray<ColumnDefShape>) =>
      defs.forEach((d) => {
        if (d.columns?.length) walk(d.columns);
        else if (typeof d.accessorFn === 'function') {
          const fn = d.accessorFn as (row: TData, index: number) => unknown;
          out.push({ id: resolveColumnId(d), get: (row) => fn(row, 0), global: d.enableGlobalFilter !== false });
        }
      });
    walk(columns.map(asShape));
    return out;
  }, [columns]);

  const excludeChildren = optionsRef.current?.excludeChildrenWhenFiltering ?? false;
  const visible = useMemo<VisibleTree<TData> | null>(() => {
    if (!model) return null;
    const filters = clientFiltering ? columnFilters.filter((f) => isColumnFilterValue(f.value)) : [];
    const search = clientFiltering ? globalFilter.trim() : '';
    if (!filters.length && !search) return { roots: model.roots, children: model.children };
    const byId = new Map(getters.map((g) => [g.id, g.get]));
    const matches = (row: TData) =>
      filters.every((f) => {
        const get = byId.get(f.id);
        return !get || !isColumnFilterValue(f.value) || matchFilter(get(row), f.value);
      }) && (!search || getters.some((g) => g.global && matchGlobal(g.get(row), search)));
    return filterTree(model, matches, excludeChildren);
  }, [model, clientFiltering, columnFilters, globalFilter, getters, excludeChildren]);

  // Open the default-expanded rows the first time each parent appears; after
  // that the user's own expand/collapse choices are kept across data updates.
  const seen = useRef(new Set<string>());
  useIsomorphicLayoutEffect(() => {
    if (!model) return;
    const opts = optionsRef.current;
    const idOf = (row: TData) => ids.map.get(row) ?? '';
    const open = defaultExpandedIds(model, idOf, opts?.defaultExpanded ?? 0, opts?.isOpenByDefault).filter(
      (id) => !seen.current.has(id),
    );
    for (const node of model.all) if (model.children.get(node)?.length) seen.current.add(idOf(node));
    if (open.length) {
      setExpanded((prev) => (prev === true ? prev : { ...prev, ...Object.fromEntries(open.map((id) => [id, true])) }));
    }
  }, [model, ids]);

  return useMemo(() => {
    if (!model || !visible) return null;
    return {
      model,
      visible,
      idOf: (row: TData) => ids.map.get(row) ?? '',
      nodeById: ids.byId,
      allIds: ids.all,
    };
  }, [model, visible, ids]);
}
