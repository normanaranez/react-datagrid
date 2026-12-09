import type { CellSelectionBounds } from '@tanstack/react-table';
import { parseTsv, toTsv, toTsvField, writeClipboard } from '../../src/features/range/clipboard';
import { mergeBounds, rangeToMatrix } from '../../src/features/range/useCellRange';

describe('toTsvField', () => {
  it('writes blanks for null and undefined', () => {
    expect(toTsvField(null)).toBe('');
    expect(toTsvField(undefined)).toBe('');
  });

  it('leaves plain text, numbers and booleans as is', () => {
    expect(toTsvField('hello world')).toBe('hello world');
    expect(toTsvField(3.5)).toBe('3.5');
    expect(toTsvField(false)).toBe('false');
  });

  it('writes dates as ISO strings', () => {
    expect(toTsvField(new Date('2024-01-02T03:04:05.000Z'))).toBe('2024-01-02T03:04:05.000Z');
  });

  it('quotes fields with tabs, newlines, carriage returns or quotes, doubling quotes', () => {
    expect(toTsvField('a\tb')).toBe('"a\tb"');
    expect(toTsvField('a\nb')).toBe('"a\nb"');
    expect(toTsvField('a\rb')).toBe('"a\rb"');
    expect(toTsvField('say "hi"')).toBe('"say ""hi"""');
  });
});

describe('toTsv', () => {
  it('joins fields with tabs and rows with newlines, with no trailing newline', () => {
    expect(toTsv([
      ['a', 1],
      ['b', null],
    ])).toBe('a\t1\nb\t');
  });

  it('returns an empty string for no rows', () => {
    expect(toTsv([])).toBe('');
  });
});

describe('parseTsv', () => {
  it('splits rows and fields', () => {
    expect(parseTsv('a\tb\nc\td')).toEqual([
      ['a', 'b'],
      ['c', 'd'],
    ]);
  });

  it('accepts CRLF and lone CR line endings', () => {
    expect(parseTsv('a\tb\r\nc\td')).toEqual([
      ['a', 'b'],
      ['c', 'd'],
    ]);
    expect(parseTsv('a\rb')).toEqual([['a'], ['b']]);
  });

  it('ignores one trailing newline (as Excel adds when copying)', () => {
    expect(parseTsv('a\tb\n')).toEqual([['a', 'b']]);
    expect(parseTsv('a\tb\r\n')).toEqual([['a', 'b']]);
  });

  it('keeps empty fields, including trailing ones', () => {
    expect(parseTsv('\ta\t')).toEqual([['', 'a', '']]);
  });

  it('parses an empty string as a single empty cell', () => {
    expect(parseTsv('')).toEqual([['']]);
  });

  it('unquotes quoted fields containing tabs, newlines and doubled quotes', () => {
    expect(parseTsv('"a\tb"\t"line1\nline2"\t"say ""hi"""')).toEqual([['a\tb', 'line1\nline2', 'say "hi"']]);
  });

  it('treats a quote in the middle of a field literally', () => {
    expect(parseTsv('5" screen\tx')).toEqual([['5" screen', 'x']]);
  });

  it('keeps a trailing newline that is inside quotes', () => {
    expect(parseTsv('"a\n"')).toEqual([['a\n']]);
  });
});

describe('TSV round trips', () => {
  const cases: [string, string[][]][] = [
    ['plain', [['a', 'b'], ['c', 'd']]],
    ['tabs', [['a\tb', 'c']]],
    ['newlines', [['multi\nline', 'x'], ['y', 'z']]],
    ['quotes', [['"quoted"', 'he said "hi"', '"']]],
    ['empty fields', [['', 'a', ''], ['', '', '']]],
    ['unicode', [['日本語', 'émoji 🎉']]],
    ['mixed', [['a\t"b"\nc', '']]],
  ];
  it.each(cases)('%s', (_name, matrix) => {
    expect(parseTsv(toTsv(matrix))).toEqual(matrix);
  });

  it('survives a trailing newline added by the clipboard', () => {
    const matrix = [['a', 'b\nc']];
    expect(parseTsv(`${toTsv(matrix)}\n`)).toEqual(matrix);
    expect(parseTsv(`${toTsv(matrix).replace(/\n/g, '\r\n')}\r\n`)).toEqual(matrix);
  });

  // Regression (fixed): toTsv writes no trailing newline but parseTsv strips one, so when the
  // last row is a single blank cell (e.g. copying a column whose last cell is
  // empty) that row is lost: toTsv([['a'], ['']]) === 'a\n' → parsed as [['a']].
  it('keeps a last row that is a single blank cell', () => {
    const matrix = [['a'], ['']];
    expect(parseTsv(toTsv(matrix))).toEqual(matrix);
  });

  it('normalizes CRLF inside quoted fields to LF', () => {
    expect(parseTsv(toTsv([['a\r\nb']]))).toEqual([['a\nb']]);
  });
});

describe('writeClipboard', () => {
  const setClipboard = (writeText: (t: string) => Promise<void>) =>
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
  afterEach(() => {
    Reflect.deleteProperty(navigator, 'clipboard');
    Reflect.deleteProperty(document, 'execCommand');
  });

  it('uses the async clipboard API when available', async () => {
    const writeText = vi.fn<(t: string) => Promise<void>>().mockResolvedValue(undefined);
    setClipboard(writeText);
    await writeClipboard('hello');
    expect(writeText).toHaveBeenCalledWith('hello');
  });

  it('falls back to a hidden textarea + execCommand when the clipboard API rejects', async () => {
    setClipboard(vi.fn<(t: string) => Promise<void>>().mockRejectedValue(new Error('denied')));
    let copied = '';
    const exec = vi.fn((cmd: string) => {
      copied = document.querySelector('textarea')?.value ?? '';
      return cmd === 'copy';
    });
    Object.defineProperty(document, 'execCommand', { value: exec, configurable: true });
    await writeClipboard('fallback');
    expect(exec).toHaveBeenCalledWith('copy');
    expect(copied).toBe('fallback');
    expect(document.querySelector('textarea')).toBeNull();
  });
});

describe('mergeBounds', () => {
  const b = (minRowIndex: number, maxRowIndex: number, minColumnIndex: number, maxColumnIndex: number): CellSelectionBounds => ({
    minRowIndex,
    maxRowIndex,
    minColumnIndex,
    maxColumnIndex,
  });

  it('returns null for no ranges', () => {
    expect(mergeBounds([])).toBeNull();
  });

  it('returns a single range unchanged', () => {
    expect(mergeBounds([b(1, 2, 3, 4)])).toEqual(b(1, 2, 3, 4));
  });

  it('returns the bounding rectangle of several ranges', () => {
    expect(mergeBounds([b(5, 6, 0, 1), b(1, 2, 3, 4), b(3, 9, 2, 2)])).toEqual(b(1, 9, 0, 4));
  });
});

describe('rangeToMatrix', () => {
  const bounds: CellSelectionBounds = { minRowIndex: 1, maxRowIndex: 2, minColumnIndex: 0, maxColumnIndex: 1 };
  const value = (r: number, c: number) => `r${r}c${c}`;

  it('reads every cell in the range, row by row', () => {
    expect(rangeToMatrix(bounds, value)).toEqual([
      ['r1c0', 'r1c1'],
      ['r2c0', 'r2c1'],
    ]);
  });

  it('prepends headers when getHeader is given', () => {
    expect(rangeToMatrix(bounds, value, (c) => `H${c}`)).toEqual([
      ['H0', 'H1'],
      ['r1c0', 'r1c1'],
      ['r2c0', 'r2c1'],
    ]);
  });

  it('handles a single cell', () => {
    expect(rangeToMatrix({ minRowIndex: 3, maxRowIndex: 3, minColumnIndex: 2, maxColumnIndex: 2 }, value)).toEqual([['r3c2']]);
  });

  it('feeds straight into toTsv', () => {
    expect(toTsv(rangeToMatrix(bounds, value, (c) => `H${c}`))).toBe('H0\tH1\nr1c0\tr1c1\nr2c0\tr2c1');
  });
});
