/**
 * Types that appear on the grid instance (`useDataGrid`) and the ref, exported so you can name them.
 */
export type { GridConfigApi, UpdateOptions } from './features/persistence/useGridConfig';
export type { ColumnNode } from './core/columnTree';
export type { ColumnInfo } from './core/columns';
export type { RowSelectionApi } from './features/selection/useRowSelection';
export type { TreeState } from './features/tree/useTreeData';
import type { ServerGroupsApi as ServerGroupsInternal } from './features/grouping/useServerGroups';
/** Server grouping state on the instance (`grid.serverGroups`). */
export type ServerGroupsApi<TData> = Omit<ServerGroupsInternal<TData>, 'tree'>;
export type { ServerNode } from './features/grouping/serverGroups';
export type { ViewsApi } from './features/persistence/views';
export type { InfiniteStatus, DataQuery } from './features/infinite/useInfiniteRows';
export type { MigrateFn } from './features/persistence/config';
