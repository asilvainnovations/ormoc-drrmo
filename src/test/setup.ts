import 'fake-indexeddb/auto';

// Node 26 can expose an optional global storage implementation. Tests use the isolated jsdom origin.
if (typeof window !== 'undefined') {
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, writable: true, value: window.localStorage });
  Object.defineProperty(globalThis, 'sessionStorage', { configurable: true, writable: true, value: window.sessionStorage });
}
