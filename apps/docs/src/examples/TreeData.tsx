import { useRef } from 'react';
import { DataGrid, type GridColumnDef, type DataGridRef } from '@normanaranez/react-gridwise';

interface FileRow {
  id: string;
  path: string[];
  type: string;
  size: number;
  modified: string;
}

const file = (path: string, type: string, size: number, modified: string): FileRow => ({
  id: path,
  path: path.split('/'),
  type,
  size,
  modified,
});

// Only files are listed: the folders ("Documents", "Work", ...) are created automatically.
const files: FileRow[] = [
  file('Documents/Work/q3-report.pdf', 'PDF', 2_400, '2026-09-30'),
  file('Documents/Work/budget.xlsx', 'Spreadsheet', 880, '2026-10-02'),
  file('Documents/Work/Contracts/acme.docx', 'Document', 120, '2026-06-14'),
  file('Documents/Work/Contracts/globex.docx', 'Document', 140, '2026-07-01'),
  file('Documents/Personal/cv.pdf', 'PDF', 310, '2026-01-20'),
  file('Documents/Personal/taxes-2025.pdf', 'PDF', 1_150, '2026-04-11'),
  file('Pictures/Holiday/beach.jpg', 'Image', 4_200, '2026-08-03'),
  file('Pictures/Holiday/sunset.jpg', 'Image', 3_900, '2026-08-04'),
  file('Pictures/avatar.png', 'Image', 220, '2025-12-02'),
  file('Music/Playlists/focus.m3u', 'Playlist', 4, '2026-03-09'),
  file('notes.txt', 'Text', 2, '2026-11-28'),
];

const columns: GridColumnDef<FileRow>[] = [
  { accessorKey: 'type', header: 'Type', size: 130, meta: { filterType: 'set' } },
  // Parents show the total size of the files under them.
  { accessorKey: 'size', header: 'Size (KB)', size: 120, meta: { align: 'right', filterType: 'number', aggregation: 'sum' } },
  { accessorKey: 'modified', header: 'Modified', size: 130, meta: { filterType: 'date' } },
];

export default function TreeData() {
  const ref = useRef<DataGridRef<FileRow>>(null);
  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-2">
        <button type="button" className="rounded border px-2 py-1 text-sm" onClick={() => ref.current?.expandAll()}>
          Expand all
        </button>
        <button type="button" className="rounded border px-2 py-1 text-sm" onClick={() => ref.current?.collapseAll()}>
          Collapse all
        </button>
      </div>
      <DataGrid
        ref={ref}
        columns={columns}
        data={files}
        getRowId={(r) => r.id}
        treeData={{ getDataPath: (r) => r.path, defaultExpanded: 1, column: { header: 'Name', showChildCount: true } }}
        selectionMode="multiple"
        checkboxSelection
        height={420}
        aria-label="Files"
      />
    </div>
  );
}
