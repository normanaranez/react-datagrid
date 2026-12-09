import '@testing-library/jest-dom/vitest';

// Tests marked `@vitest-environment node` (SSR) have no DOM: only patch it when it exists.
if (typeof HTMLElement !== 'undefined') {
  // jsdom has no layout. Give elements a size so the virtualizers render rows and columns.
  Object.defineProperties(HTMLElement.prototype, {
    offsetHeight: { configurable: true, get: () => 600 },
    offsetWidth: { configurable: true, get: () => 1200 },
    clientHeight: { configurable: true, get: () => 600 },
    clientWidth: { configurable: true, get: () => 1200 },
  });

  class ResizeObserverMock {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  globalThis.ResizeObserver ??= ResizeObserverMock as unknown as typeof ResizeObserver;

  if (!('scrollTo' in HTMLElement.prototype)) {
    Object.defineProperty(HTMLElement.prototype, 'scrollTo', { value: () => undefined, configurable: true });
  }
  if (typeof CSS === 'undefined' || !CSS.escape) {
    (globalThis as { CSS?: unknown }).CSS = { escape: (s: string) => s.replace(/["\\]/g, '\\$&') };
  }
}
