import { toCsv, toCsvField, exportCsv } from '../../src/features/export/exportCsv';
import { toExcelRows } from '../../src/features/export/exportExcel';
import { buildExportHeaderRows, getCopyValue, getExportValue, type ExportLeaf } from '../../src/features/export/buildExportTable';
import type { ExportTable } from '../../src/features/export/exportModel';

const leaf = (id: string, ...groups: [string, string][]): ExportLeaf => ({
  id,
  path: [...groups.map(([gid, label]) => ({ id: gid, label })), { id, label: id.toUpperCase() }],
});

/** First name / Last name under "Name", Age / City under "Details", Joined alone. */
const groupedLeaves: ExportLeaf[] = [
  leaf('firstName', ['name', 'Name']),
  leaf('lastName', ['name', 'Name']),
  leaf('age', ['details', 'Details']),
  leaf('city', ['details', 'Details']),
  leaf('joined'),
];

describe('toCsvField formula safety', () => {
  it('neutralises text that a spreadsheet would run as a formula', () => {
    expect(toCsvField('=HYPERLINK("http://x")')).toBe('"\'=HYPERLINK(""http://x"")"');
    expect(toCsvField('+1')).toBe("'+1");
    expect(toCsvField('-a')).toBe("'-a");
    expect(toCsvField('@SUM(A1)')).toBe("'@SUM(A1)");
  });
  it('leaves numbers alone', () => {
    expect(toCsvField(-5)).toBe('-5');
  });
});

describe('toCsvField', () => {
  it('writes blanks for null', () => {
    expect(toCsvField(null)).toBe('');
  });

  it('writes plain values unquoted', () => {
    expect(toCsvField('abc')).toBe('abc');
    expect(toCsvField(12.5)).toBe('12.5');
    expect(toCsvField(true)).toBe('true');
  });

  it('writes dates as ISO strings', () => {
    expect(toCsvField(new Date('2024-05-06T07:08:09.000Z'))).toBe('2024-05-06T07:08:09.000Z');
  });

  it('quotes commas, quotes, newlines and carriage returns, doubling quotes', () => {
    expect(toCsvField('a,b')).toBe('"a,b"');
    expect(toCsvField('say "hi"')).toBe('"say ""hi"""');
    expect(toCsvField('a\nb')).toBe('"a\nb"');
    expect(toCsvField('a\r\nb')).toBe('"a\r\nb"');
  });

  it('quotes leading or trailing whitespace so it survives', () => {
    expect(toCsvField(' a')).toBe('" a"');
    expect(toCsvField('a ')).toBe('"a "');
    expect(toCsvField('a b')).toBe('a b');
  });
});

describe('toCsv', () => {
  const table: ExportTable = {
    headerRows: buildExportHeaderRows(groupedLeaves),
    columns: groupedLeaves.map((l) => ({ id: l.id, label: l.id, width: 100 })),
    rows: [
      ['Ada', 'Lovelace', 36, 'London', '1815-12-10'],
      ['Grace', 'Hopper, RDML', 85, null, new Date('1906-12-09T00:00:00.000Z')],
    ],
  };

  it('repeats group labels over every spanned column and joins lines with CRLF', () => {
    expect(toCsv(table)).toBe(
      [
        'Name,Name,Details,Details,',
        'FIRSTNAME,LASTNAME,AGE,CITY,JOINED',
        'Ada,Lovelace,36,London,1815-12-10',
        'Grace,"Hopper, RDML",85,,1906-12-09T00:00:00.000Z',
      ].join('\r\n'),
    );
  });

  it('omits header rows when includeHeaders is false', () => {
    expect(toCsv(table, false).split('\r\n')).toHaveLength(2);
  });

  it('every line has the same number of fields', () => {
    const counts = toCsv({ ...table, rows: [] })
      .split('\r\n')
      .map((l) => l.split(',').length);
    expect(new Set(counts).size).toBe(1);
  });

  it('is empty for an empty table without headers', () => {
    expect(toCsv({ headerRows: [], columns: [], rows: [] }, false)).toBe('');
  });
});

describe('exportCsv', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('downloads a UTF-8 CSV blob prefixed with a BOM and adds the extension', async () => {
    const blobs: Blob[] = [];
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      value: (b: Blob) => {
        blobs.push(b);
        return 'blob:test';
      },
    });
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: () => undefined });
    const names: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      names.push(this.download);
    });

    exportCsv({ headerRows: [[{ label: 'A', span: 1 }]], columns: [], rows: [['é']] }, 'people');

    expect(names).toEqual(['people.csv']);
    const blob = blobs[0] as Blob;
    expect(blob.type).toBe('text/csv;charset=utf-8');
    const bytes = new Uint8Array(await blob.arrayBuffer());
    expect(Array.from(bytes.slice(0, 3))).toEqual([0xef, 0xbb, 0xbf]);
    expect(new TextDecoder().decode(bytes.slice(3))).toBe('A\r\né');

    exportCsv({ headerRows: [], columns: [], rows: [] }, 'already.csv');
    expect(names[1]).toBe('already.csv');
  });
});

describe('buildExportHeaderRows', () => {
  it('builds a single header row for flat columns', () => {
    expect(buildExportHeaderRows([leaf('a'), leaf('b')])).toEqual([
      [
        { label: 'A', span: 1 },
        { label: 'B', span: 1 },
      ],
    ]);
  });

  it('merges consecutive leaves of the same group and leaves a blank over ungrouped leaves', () => {
    expect(buildExportHeaderRows(groupedLeaves)).toEqual([
      [
        { label: 'Name', span: 2 },
        { label: 'Details', span: 2 },
        { label: '', span: 1 },
      ],
      [
        { label: 'FIRSTNAME', span: 1 },
        { label: 'LASTNAME', span: 1 },
        { label: 'AGE', span: 1 },
        { label: 'CITY', span: 1 },
        { label: 'JOINED', span: 1 },
      ],
    ]);
  });

  it('does not merge a group split by another column', () => {
    const rows = buildExportHeaderRows([leaf('a', ['g', 'G']), leaf('x'), leaf('b', ['g', 'G'])]);
    expect(rows[0]).toEqual([
      { label: 'G', span: 1 },
      { label: '', span: 1 },
      { label: 'G', span: 1 },
    ]);
  });

  it('does not merge different adjacent groups that share a label', () => {
    const rows = buildExportHeaderRows([leaf('a', ['g1', 'Same']), leaf('b', ['g2', 'Same'])]);
    expect(rows[0]).toEqual([
      { label: 'Same', span: 1 },
      { label: 'Same', span: 1 },
    ]);
  });

  it('handles mixed depths, top-aligning groups and keeping leaves in the last row', () => {
    const rows = buildExportHeaderRows([
      leaf('a', ['outer', 'Outer'], ['inner', 'Inner']),
      leaf('b', ['outer', 'Outer'], ['inner', 'Inner']),
      leaf('c', ['outer', 'Outer']),
      leaf('d'),
    ]);
    expect(rows).toEqual([
      [
        { label: 'Outer', span: 3 },
        { label: '', span: 1 },
      ],
      [
        { label: 'Inner', span: 2 },
        { label: '', span: 1 },
        { label: '', span: 1 },
      ],
      [
        { label: 'A', span: 1 },
        { label: 'B', span: 1 },
        { label: 'C', span: 1 },
        { label: 'D', span: 1 },
      ],
    ]);
    // Every row spans the same number of leaf columns.
    for (const row of rows) expect(row.reduce((s, h) => s + h.span, 0)).toBe(4);
  });

  it('returns one empty row for no leaves', () => {
    expect(buildExportHeaderRows([])).toEqual([[]]);
  });
});

describe('toExcelRows', () => {
  const table: ExportTable = {
    headerRows: buildExportHeaderRows(groupedLeaves),
    columns: [],
    rows: [['Ada', null, 36, true, new Date('2024-01-01T00:00:00.000Z')]],
  };

  it('writes group headers as bold column-spanning cells padded with nulls', () => {
    const [groups, leaves] = toExcelRows(table);
    expect(groups).toEqual([
      { value: 'Name', type: String, fontWeight: 'bold', columnSpan: 2, align: 'center' },
      null,
      { value: 'Details', type: String, fontWeight: 'bold', columnSpan: 2, align: 'center' },
      null,
      { value: '', type: String, fontWeight: 'bold', columnSpan: 1, align: 'left' },
    ]);
    expect(groups).toHaveLength(5);
    expect(leaves).toHaveLength(5);
    expect(leaves?.[0]).toMatchObject({ value: 'FIRSTNAME', columnSpan: 1, align: 'left' });
  });

  it('keeps numbers, booleans and dates typed', () => {
    const rows = toExcelRows(table);
    expect(rows[2]).toEqual([
      { value: 'Ada', type: String },
      null,
      { value: 36, type: Number },
      { value: true, type: Boolean },
      { value: new Date('2024-01-01T00:00:00.000Z'), type: Date, format: 'yyyy-mm-dd' },
    ]);
  });

  it('omits headers when includeHeaders is false', () => {
    expect(toExcelRows(table, false)).toHaveLength(1);
  });
});

describe('getExportValue', () => {
  const row = { first: 'Ada', last: 'Lovelace' };

  it('uses exportValue first, for any value', () => {
    expect(getExportValue(null, row, { exportValue: (_v, r) => (r as typeof row).last })).toBe('Lovelace');
    expect(getExportValue(5, row, { exportValue: (v) => (v as number) * 2, valueFormatter: () => 'never' })).toBe(10);
  });

  it('keeps raw numbers, booleans and dates typed even with a valueFormatter', () => {
    const fmt = { valueFormatter: () => 'formatted' };
    const d = new Date(0);
    expect(getExportValue(42, row, fmt)).toBe(42);
    expect(getExportValue(false, row, fmt)).toBe(false);
    expect(getExportValue(d, row, fmt)).toBe(d);
  });

  it('returns null for null and undefined', () => {
    expect(getExportValue(null, row, undefined)).toBeNull();
    expect(getExportValue(undefined, row, { valueFormatter: () => 'x' })).toBeNull();
  });

  it('uses valueFormatter for strings and objects', () => {
    expect(getExportValue('ada', row, { valueFormatter: (v) => String(v).toUpperCase() })).toBe('ADA');
    expect(getExportValue({ a: 1 }, row, { valueFormatter: () => 'obj' })).toBe('obj');
  });

  it('JSON-encodes objects and stringifies everything else', () => {
    expect(getExportValue({ a: 1 }, row, undefined)).toBe('{"a":1}');
    expect(getExportValue(['x'], row, {})).toBe('["x"]');
    expect(getExportValue('plain', row, undefined)).toBe('plain');
  });
});

describe('getCopyValue', () => {
  it('uses valueFormatter first, even for null', () => {
    expect(getCopyValue(null, {}, { valueFormatter: () => 'n/a' })).toBe('n/a');
  });

  it('formats blanks, dates, objects and primitives as text', () => {
    expect(getCopyValue(undefined, {}, undefined)).toBe('');
    expect(getCopyValue(new Date('2024-02-03T10:00:00.000Z'), {}, undefined)).toBe('2024-02-03');
    expect(getCopyValue({ a: 1 }, {}, undefined)).toBe('{"a":1}');
    expect(getCopyValue(7, {}, undefined)).toBe('7');
  });
});
