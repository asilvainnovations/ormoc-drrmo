import 'fake-indexeddb/auto';

// Vitest runs in jsdom. Bind its per-origin storage explicitly so code using
// globalThis.localStorage behaves consistently under Node 26.
if (typeof window !== 'undefined') {
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, writable: true, value: window.localStorage });
  Object.defineProperty(globalThis, 'sessionStorage', { configurable: true, writable: true, value: window.sessionStorage });
}
