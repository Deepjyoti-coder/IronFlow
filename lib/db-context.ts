import { AsyncLocalStorage } from "node:async_hooks";

const d1Storage = new AsyncLocalStorage<D1Database | undefined>();

export function runWithD1<T>(db: D1Database | undefined, run: () => T): T {
  return d1Storage.run(db, run);
}

export function getRequestD1(): D1Database | undefined {
  return d1Storage.getStore();
}
