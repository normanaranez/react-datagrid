import {
  isColumnFilterValue,
  isFilterEmpty,
  matchDate,
  matchFilter,
  matchGlobal,
  matchNumber,
  matchSet,
  matchText,
  toDayKey,
  type DateFilterValue,
  type NumberFilterValue,
  type TextFilterValue,
} from '../../src/features/filter/filterFns';

const text = (op: TextFilterValue['op'], value?: string): TextFilterValue =>
  value === undefined ? { kind: 'text', op } : { kind: 'text', op, value };
const num = (op: NumberFilterValue['op'], value?: number, valueTo?: number): NumberFilterValue => ({
  kind: 'number',
  op,
  ...(value === undefined ? {} : { value }),
  ...(valueTo === undefined ? {} : { valueTo }),
});
const date = (op: DateFilterValue['op'], value?: string, valueTo?: string): DateFilterValue => ({
  kind: 'date',
  op,
  ...(value === undefined ? {} : { value }),
  ...(valueTo === undefined ? {} : { valueTo }),
});

describe('matchText', () => {
  it('contains / notContains, case-insensitively', () => {
    expect(matchText('Hello World', text('contains', 'WORLD'))).toBe(true);
    expect(matchText('Hello', text('contains', 'xyz'))).toBe(false);
    expect(matchText('Hello', text('notContains', 'xyz'))).toBe(true);
    expect(matchText('Hello', text('notContains', 'ell'))).toBe(false);
  });

  it('equals, startsWith, endsWith', () => {
    expect(matchText('Paris', text('equals', 'paris'))).toBe(true);
    expect(matchText('Paris!', text('equals', 'paris'))).toBe(false);
    expect(matchText('Paris', text('startsWith', 'pa'))).toBe(true);
    expect(matchText('Paris', text('startsWith', 'ri'))).toBe(false);
    expect(matchText('Paris', text('endsWith', 'RIS'))).toBe(true);
    expect(matchText('Paris', text('endsWith', 'Par'))).toBe(false);
  });

  it('blank / notBlank treat null, undefined and empty string as blank', () => {
    for (const v of [null, undefined, '']) {
      expect(matchText(v, text('blank'))).toBe(true);
      expect(matchText(v, text('notBlank'))).toBe(false);
    }
    expect(matchText(0, text('blank'))).toBe(false);
    expect(matchText(' ', text('notBlank'))).toBe(true);
  });

  it('matches everything when the value is empty', () => {
    expect(matchText('x', text('equals'))).toBe(true);
    expect(matchText(null, text('contains', ''))).toBe(true);
  });

  it('matches non-string values through their text form', () => {
    expect(matchText(12345, text('contains', '234'))).toBe(true);
    expect(matchText(true, text('equals', 'TRUE'))).toBe(true);
    expect(matchText(new Date('2024-03-05T00:00:00Z'), text('startsWith', '2024-03-05'))).toBe(true);
    expect(matchText(null, text('contains', 'null'))).toBe(false);
  });
});

describe('matchNumber', () => {
  it('compares with each operator', () => {
    expect(matchNumber(5, num('eq', 5))).toBe(true);
    expect(matchNumber(5, num('ne', 5))).toBe(false);
    expect(matchNumber(4, num('lt', 5))).toBe(true);
    expect(matchNumber(5, num('lt', 5))).toBe(false);
    expect(matchNumber(5, num('lte', 5))).toBe(true);
    expect(matchNumber(6, num('gt', 5))).toBe(true);
    expect(matchNumber(5, num('gt', 5))).toBe(false);
    expect(matchNumber(5, num('gte', 5))).toBe(true);
  });

  it('between is inclusive and order-independent', () => {
    expect(matchNumber(10, num('between', 10, 20))).toBe(true);
    expect(matchNumber(20, num('between', 10, 20))).toBe(true);
    expect(matchNumber(15, num('between', 20, 10))).toBe(true);
    expect(matchNumber(21, num('between', 10, 20))).toBe(false);
  });

  it('between without an upper bound means >= value', () => {
    expect(matchNumber(100, num('between', 10))).toBe(true);
    expect(matchNumber(9, num('between', 10))).toBe(false);
    expect(matchNumber(9, num('between', 10, Number.NaN))).toBe(false);
  });

  it('parses numeric strings and rejects non-numeric values', () => {
    expect(matchNumber('42', num('eq', 42))).toBe(true);
    expect(matchNumber(' 7 ', num('eq', 7))).toBe(true);
    expect(matchNumber('abc', num('gt', 0))).toBe(false);
    expect(matchNumber(null, num('gt', 0))).toBe(false);
    expect(matchNumber(Number.NaN, num('ne', 1))).toBe(false);
  });

  it('blank matches null, empty, NaN and non-numeric strings', () => {
    expect(matchNumber(null, num('blank'))).toBe(true);
    expect(matchNumber('', num('blank'))).toBe(true);
    expect(matchNumber(Number.NaN, num('blank'))).toBe(true);
    expect(matchNumber(0, num('blank'))).toBe(false);
  });

  it('matches everything without a value', () => {
    expect(matchNumber(null, num('eq'))).toBe(true);
    expect(matchNumber(1, num('gt', Number.NaN))).toBe(true);
  });

  it('handles zero and negative numbers', () => {
    expect(matchNumber(0, num('eq', 0))).toBe(true);
    expect(matchNumber(-5, num('lt', 0))).toBe(true);
    expect(matchNumber('-3.5', num('between', -4, -3))).toBe(true);
  });
});

describe('toDayKey', () => {
  it('passes plain YYYY-MM-DD strings through unchanged', () => {
    expect(toDayKey('2024-02-29')).toBe('2024-02-29');
  });

  it('uses the local calendar day for dates, timestamps and ISO date-times', () => {
    const d = new Date(2024, 0, 5, 23, 30);
    expect(toDayKey(d)).toBe('2024-01-05');
    expect(toDayKey(d.getTime())).toBe('2024-01-05');
    expect(toDayKey('2024-01-05T10:00:00')).toBe('2024-01-05');
  });

  it('returns null for invalid input', () => {
    expect(toDayKey('not a date')).toBeNull();
    expect(toDayKey(null)).toBeNull();
    expect(toDayKey({})).toBeNull();
    expect(toDayKey(new Date(Number.NaN))).toBeNull();
  });
});

describe('matchDate', () => {
  it('on / before / after compare calendar days', () => {
    expect(matchDate('2024-03-10', date('on', '2024-03-10'))).toBe(true);
    expect(matchDate(new Date(2024, 2, 10, 18), date('on', '2024-03-10'))).toBe(true);
    expect(matchDate('2024-03-09', date('before', '2024-03-10'))).toBe(true);
    expect(matchDate('2024-03-10', date('before', '2024-03-10'))).toBe(false);
    expect(matchDate('2024-03-11', date('after', '2024-03-10'))).toBe(true);
    expect(matchDate('2024-03-10', date('after', '2024-03-10'))).toBe(false);
  });

  it('between is inclusive and order-independent', () => {
    expect(matchDate('2024-03-01', date('between', '2024-03-01', '2024-03-31'))).toBe(true);
    expect(matchDate('2024-03-31', date('between', '2024-03-31', '2024-03-01'))).toBe(true);
    expect(matchDate('2024-04-01', date('between', '2024-03-01', '2024-03-31'))).toBe(false);
  });

  it('between without an end date means on or after', () => {
    expect(matchDate('2030-01-01', date('between', '2024-03-01'))).toBe(true);
    expect(matchDate('2024-02-29', date('between', '2024-03-01'))).toBe(false);
  });

  it('matches everything without a value, and rejects blank cells once a value is set', () => {
    expect(matchDate(null, date('on'))).toBe(true);
    expect(matchDate(null, date('on', '2024-01-01'))).toBe(false);
    expect(matchDate('garbage', date('after', '2024-01-01'))).toBe(false);
  });

  describe('presets (relative to the current time)', () => {
    beforeEach(() => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date(2024, 5, 3, 12, 0)); // 3 June 2024, local time
    });
    afterEach(() => {
      vi.useRealTimers();
    });

    it('today', () => {
      expect(matchDate('2024-06-03', date('today'))).toBe(true);
      expect(matchDate(new Date(2024, 5, 3, 0, 1), date('today'))).toBe(true);
      expect(matchDate('2024-06-02', date('today'))).toBe(false);
      expect(matchDate(null, date('today'))).toBe(false);
    });

    it('last7Days includes today and the six previous days, across a month boundary', () => {
      expect(matchDate('2024-06-03', date('last7Days'))).toBe(true);
      expect(matchDate('2024-05-28', date('last7Days'))).toBe(true);
      expect(matchDate('2024-05-27', date('last7Days'))).toBe(false);
      expect(matchDate('2024-06-04', date('last7Days'))).toBe(false);
      expect(matchDate(null, date('last7Days'))).toBe(false);
    });

    it('thisMonth matches the current month and year only', () => {
      expect(matchDate('2024-06-01', date('thisMonth'))).toBe(true);
      expect(matchDate('2024-06-30', date('thisMonth'))).toBe(true);
      expect(matchDate('2024-05-31', date('thisMonth'))).toBe(false);
      expect(matchDate('2023-06-15', date('thisMonth'))).toBe(false);
      expect(matchDate(undefined, date('thisMonth'))).toBe(false);
    });

    it('presets ignore value/valueTo', () => {
      expect(matchDate('2024-06-03', date('today', '1999-01-01'))).toBe(true);
    });

    it('accepts an explicit `now`', () => {
      expect(matchDate('2020-01-01', date('today'), new Date(2020, 0, 1, 9))).toBe(true);
    });

    it('last7Days handles a year boundary', () => {
      vi.setSystemTime(new Date(2025, 0, 2, 8, 0));
      expect(matchDate('2024-12-27', date('last7Days'))).toBe(true);
      expect(matchDate('2024-12-26', date('last7Days'))).toBe(false);
    });
  });
});

describe('matchSet', () => {
  it('matches values in the set by their text form', () => {
    expect(matchSet('Paris', { kind: 'set', values: ['Paris', 'Lima'] })).toBe(true);
    expect(matchSet('Tokyo', { kind: 'set', values: ['Paris', 'Lima'] })).toBe(false);
    expect(matchSet(42, { kind: 'set', values: ['42'] })).toBe(true);
    expect(matchSet(true, { kind: 'set', values: ['true'] })).toBe(true);
  });

  it('is case-sensitive', () => {
    expect(matchSet('paris', { kind: 'set', values: ['Paris'] })).toBe(false);
  });

  it('matches blanks through the empty string', () => {
    expect(matchSet(null, { kind: 'set', values: [''] })).toBe(true);
    expect(matchSet(undefined, { kind: 'set', values: ['Paris'] })).toBe(false);
  });

  it('an empty set matches nothing (nothing ticked)', () => {
    expect(matchSet('Paris', { kind: 'set', values: [] })).toBe(false);
  });
});

describe('matchFilter', () => {
  it('dispatches on kind', () => {
    expect(matchFilter('abc', text('contains', 'b'))).toBe(true);
    expect(matchFilter(5, num('gt', 4))).toBe(true);
    expect(matchFilter('2024-01-01', date('on', '2024-01-01'))).toBe(true);
    expect(matchFilter('x', { kind: 'set', values: ['x'] })).toBe(true);
    expect(matchFilter('x', { kind: 'set', values: ['y'] })).toBe(false);
  });
});

describe('isColumnFilterValue', () => {
  it('accepts the four kinds only', () => {
    expect(isColumnFilterValue({ kind: 'text', op: 'contains' })).toBe(true);
    expect(isColumnFilterValue({ kind: 'set', values: [] })).toBe(true);
    expect(isColumnFilterValue({ kind: 'other' })).toBe(false);
    expect(isColumnFilterValue('text')).toBe(false);
    expect(isColumnFilterValue(null)).toBe(false);
    expect(isColumnFilterValue({})).toBe(false);
  });
});

describe('isFilterEmpty', () => {
  it('treats non-filter values as empty', () => {
    expect(isFilterEmpty(undefined)).toBe(true);
    expect(isFilterEmpty('abc')).toBe(true);
    expect(isFilterEmpty({ kind: 'nope' })).toBe(true);
  });

  it('text: empty without a value, unless blank/notBlank', () => {
    expect(isFilterEmpty(text('contains'))).toBe(true);
    expect(isFilterEmpty(text('contains', ''))).toBe(true);
    expect(isFilterEmpty(text('contains', 'a'))).toBe(false);
    expect(isFilterEmpty(text('blank'))).toBe(false);
    expect(isFilterEmpty(text('notBlank'))).toBe(false);
  });

  it('number: empty without a finite value, unless blank', () => {
    expect(isFilterEmpty(num('eq'))).toBe(true);
    expect(isFilterEmpty(num('eq', Number.NaN))).toBe(true);
    expect(isFilterEmpty(num('eq', 0))).toBe(false);
    expect(isFilterEmpty(num('blank'))).toBe(false);
  });

  it('date: empty without a value, unless a preset', () => {
    expect(isFilterEmpty(date('on'))).toBe(true);
    expect(isFilterEmpty(date('on', '2024-01-01'))).toBe(false);
    expect(isFilterEmpty(date('today'))).toBe(false);
    expect(isFilterEmpty(date('last7Days'))).toBe(false);
    expect(isFilterEmpty(date('thisMonth'))).toBe(false);
  });

  it('set: never empty (an empty set hides every row)', () => {
    expect(isFilterEmpty({ kind: 'set', values: [] })).toBe(false);
  });
});

describe('matchGlobal', () => {
  it('is a trimmed, case-insensitive contains', () => {
    expect(matchGlobal('Berlin', '  ERL ')).toBe(true);
    expect(matchGlobal('Berlin', 'paris')).toBe(false);
  });

  it('matches everything for an empty or whitespace search', () => {
    expect(matchGlobal('x', '')).toBe(true);
    expect(matchGlobal(null, '   ')).toBe(true);
  });

  it('matches numbers and never matches null against a real search', () => {
    expect(matchGlobal(2024, '02')).toBe(true);
    expect(matchGlobal(null, 'a')).toBe(false);
    expect(matchGlobal(undefined, 'undefined')).toBe(false);
  });
});

describe('number and date operators for 1.0', () => {
  it('number filters use the same long operator names as text filters', () => {
    expect(matchNumber(5, num('equals', 5))).toBe(true);
    expect(matchNumber(5, num('notEquals', 5))).toBe(false);
    expect(matchNumber(4, num('lessThan', 5))).toBe(true);
    expect(matchNumber(5, num('lessThanOrEqual', 5))).toBe(true);
    expect(matchNumber(6, num('greaterThan', 5))).toBe(true);
    expect(matchNumber(5, num('greaterThanOrEqual', 5))).toBe(true);
  });

  it('the old short number operators still match until 1.0', () => {
    expect(matchNumber(5, num('eq', 5))).toBe(true);
    expect(matchNumber(6, num('gte', 5))).toBe(true);
  });

  it('notBlank keeps number cells that have a value, and counts as a filter without one', () => {
    expect(matchNumber(0, num('notBlank'))).toBe(true);
    expect(matchNumber(null, num('notBlank'))).toBe(false);
    expect(isFilterEmpty(num('notBlank'))).toBe(false);
  });

  it('date filters have blank and notBlank', () => {
    expect(matchDate(null, date('blank'))).toBe(true);
    expect(matchDate('2024-03-10', date('blank'))).toBe(false);
    expect(matchDate('2024-03-10', date('notBlank'))).toBe(true);
    expect(matchDate('', date('notBlank'))).toBe(false);
    expect(isFilterEmpty(date('blank'))).toBe(false);
  });
});
