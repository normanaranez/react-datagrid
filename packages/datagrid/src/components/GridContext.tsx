'use client';
import { createContext, useContext, type RefObject } from 'react';
import type { RowData } from '@tanstack/react-table';
import type { Virtualizer } from '@tanstack/react-virtual';
import type { DataGridInstance } from '../core/useDataGrid';
import type { ClassNameSlot, ContextMenuItem, ContextMenuParams, ExportOptions } from '../types';
import type { ColumnLayout } from './layout';

export interface GridUiContextValue<TData extends RowData = RowData> {
  grid: DataGridInstance<TData>;
  rootRef: RefObject<HTMLDivElement | null>;
  scrollRef: RefObject<HTMLDivElement | null>;
  searchRef: RefObject<HTMLInputElement | null>;
  portal: HTMLElement | null;
  layout: ColumnLayout<TData>;
  rowVirtualizer: Virtualizer<HTMLDivElement, HTMLDivElement>;
  columnVirtualizer: Virtualizer<HTMLDivElement, HTMLDivElement>;
  dynamicRowHeight: boolean;
  headerRowCount: number;
  classNames: Partial<Record<ClassNameSlot, string>>;
  rowHeight: number;
  headerHeight: number;
  isRtl: boolean;
  floatingFilters: boolean;
  /** Opens a header's filter popover. */
  filterOpenFor: string | null;
  setFilterOpenFor: (id: string | null) => void;
  autosize: (columnIds?: string[]) => void;
  /** Focuses a grid cell (e.g. after an editor closes). */
  focusCell: (rowId: string, columnId: string) => void;
  /** Row editing: moves to the row's next or previous editor without saving. */
  moveRowEditor: (rowId: string, columnId: string, move: 'next' | 'previous') => void;
  exportData: (options: ExportOptions) => Promise<void>;
  exportProgress: { loaded: number; total?: number } | null;
  cancelExport: () => void;
  exportMenuOpen: boolean;
  setExportMenuOpen: (open: boolean) => void;
  openShortcuts: () => void;
  formatHotkey: (action: string) => string | undefined;
  getFilterOptions?: (columnId: string) => Promise<string[]> | string[];
  getContextMenuItems?: (params: ContextMenuParams<TData>) => ContextMenuItem[];
  onRenderError?: (error: unknown, info: { rowId: string; columnId: string }) => void;
}

export const GridUiContext = createContext<GridUiContextValue | null>(null);

export function useGridUi<TData extends RowData = RowData>(): GridUiContextValue<TData> {
  const ctx = useContext(GridUiContext);
  if (!ctx) throw new Error('[datagrid] Grid components must be rendered inside <DataGrid>.');
  return ctx as unknown as GridUiContextValue<TData>;
}
