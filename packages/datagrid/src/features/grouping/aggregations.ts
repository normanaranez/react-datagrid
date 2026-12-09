import type { AggregationKind, BivariantFn } from '../../types';

const nums = (values: readonly unknown[]): number[] =>
  values.filter((v): v is number => typeof v === 'number' && Number.isFinite(v));

/** Built-in aggregations. Non-numeric values are ignored (except by `count`). */
export const aggregations: Record<AggregationKind, (values: readonly unknown[]) => number | null> = {
  sum: (values) => nums(values).reduce((a, b) => a + b, 0),
  avg: (values) => {
    const n = nums(values);
    return n.length ? n.reduce((a, b) => a + b, 0) / n.length : null;
  },
  min: (values) => {
    const n = nums(values);
    return n.length ? Math.min(...n) : null;
  },
  max: (values) => {
    const n = nums(values);
    return n.length ? Math.max(...n) : null;
  },
  count: (values) => values.length,
};

export function aggregate(
  kind: AggregationKind | BivariantFn<[values: unknown[]], unknown>,
  values: unknown[],
): unknown {
  return typeof kind === 'function' ? kind(values) : aggregations[kind](values);
}
