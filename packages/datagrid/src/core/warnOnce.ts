'use client';
import { useEffect } from 'react';

const warned = new Set<string>();

const isDev = (): boolean => {
  const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env;
  return env?.NODE_ENV !== 'production';
};

/** Logs `message` once per page load while `condition` holds, in development only. */
export function useWarnOnce(condition: boolean, message: string): void {
  useEffect(() => {
    if (!condition || warned.has(message) || !isDev()) return;
    warned.add(message);
    console.warn(message);
  }, [condition, message]);
}

/** Outside React: logs `message` once per page load, in development only. */
export function warnOnce(message: string): void {
  if (warned.has(message) || !isDev()) return;
  warned.add(message);
  console.warn(message);
}

/** Test helper: forget which warnings were logged. */
export function resetWarnings(): void {
  warned.clear();
}
