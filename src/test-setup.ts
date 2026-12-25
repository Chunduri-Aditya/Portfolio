import '@testing-library/jest-dom/vitest';
import { MotionGlobalConfig } from 'framer-motion';

// Resolve Framer Motion animations (incl. AnimatePresence exit) synchronously in tests,
// so a node is actually gone from the DOM by the time an assertion runs.
MotionGlobalConfig.skipAnimations = true;

/**
 * jsdom doesn't implement these browser APIs. Framer Motion (useInView,
 * useReducedMotion) and a few components touch them, so stub them for tests.
 */
class IntersectionObserverStub {
  readonly root = null;
  readonly rootMargin = '';
  readonly thresholds: ReadonlyArray<number> = [];
  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords(): IntersectionObserverEntry[] {
    return [];
  }
}

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}

const g = globalThis as unknown as Record<string, unknown>;
if (!('IntersectionObserver' in globalThis)) {
  g.IntersectionObserver = IntersectionObserverStub;
}
if (!('ResizeObserver' in globalThis)) {
  g.ResizeObserver = ResizeObserverStub;
}
if (!globalThis.matchMedia) {
  globalThis.matchMedia = (query: string) =>
    ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }) as unknown as MediaQueryList;
}

/**
 * jsdom has no WebGL, and its getContext only logs "not implemented". Answer
 * null instead, which is what a real browser without WebGL does.
 */
HTMLCanvasElement.prototype.getContext = (() => null) as typeof HTMLCanvasElement.prototype.getContext;
