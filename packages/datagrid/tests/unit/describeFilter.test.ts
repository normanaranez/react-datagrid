import { expect, test } from 'vitest';
import { describeFilter } from '../../src/features/filter/FilterChips';
import { en } from '../../src';

test('filter chips describe long, old and blank number and date operators', () => {
  expect(describeFilter({ kind: 'number', op: 'greaterThanOrEqual', value: 40 }, en)).toBe('≥ 40');
  expect(describeFilter({ kind: 'number', op: 'gte', value: 40 }, en)).toBe('≥ 40');
  expect(describeFilter({ kind: 'number', op: 'notEquals', value: 1 }, en)).toBe('≠ 1');
  expect(describeFilter({ kind: 'number', op: 'notBlank' }, en)).toBe('Not blank');
  expect(describeFilter({ kind: 'date', op: 'blank' }, en)).toBe('Blank');
  expect(describeFilter({ kind: 'date', op: 'notBlank' }, en)).toBe('Not blank');
});
