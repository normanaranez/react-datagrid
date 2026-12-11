import { describe, expect, test } from 'vitest';
import { planPaste } from '../../src/features/editing/pastePlan';

const cellsOf = (r: ReturnType<typeof planPaste>) => r.cells.map((c) => `${c.rowIndex},${c.columnIndex}=${c.text}`);

describe('planPaste', () => {
  test('a single value fills the selected range', () => {
    const plan = planPaste({
      matrix: [['x']],
      bounds: { minRowIndex: 1, maxRowIndex: 2, minColumnIndex: 0, maxColumnIndex: 1 },
      focused: { rowIndex: 1, columnIndex: 0 },
      rowCount: 5,
      columnCount: 3,
    });
    expect(cellsOf(plan)).toEqual(['1,0=x', '1,1=x', '2,0=x', '2,1=x']);
  });

  test('a matrix pastes from the top-left and clips at the edges', () => {
    const plan = planPaste({
      matrix: [
        ['a', 'b', 'c'],
        ['d', 'e', 'f'],
        ['g', 'h', 'i'],
      ],
      bounds: { minRowIndex: 3, maxRowIndex: 4, minColumnIndex: 1, maxColumnIndex: 2 },
      focused: null,
      rowCount: 5,
      columnCount: 3,
    });
    expect(cellsOf(plan)).toEqual(['3,1=a', '3,2=b', '4,1=d', '4,2=e']);
  });

  test('with no range it starts at the focused cell', () => {
    const plan = planPaste({
      matrix: [['a', 'b']],
      bounds: null,
      focused: { rowIndex: 0, columnIndex: 1 },
      rowCount: 2,
      columnCount: 4,
    });
    expect(cellsOf(plan)).toEqual(['0,1=a', '0,2=b']);
  });

  test('nothing is planned without a range or a focused cell', () => {
    expect(planPaste({ matrix: [['a']], bounds: null, focused: null, rowCount: 2, columnCount: 2 }).cells).toEqual([]);
  });
});
