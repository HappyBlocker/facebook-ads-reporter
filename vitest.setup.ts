import "@testing-library/jest-dom/vitest";

// jsdom does not implement ResizeObserver, but Recharts' ResponsiveContainer
// instantiates one on render. jsdom has no layout engine, so a no-op stub is
// the correct test-environment polyfill (no other test relies on observation).
class ResizeObserverStub {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}

globalThis.ResizeObserver =
  ResizeObserverStub as unknown as typeof ResizeObserver;
