interface Entry<T> {
  value: T;
  storedAt: number;
}

export interface TtlCache<T> {
  getOrSet(key: string, producer: () => Promise<T>): Promise<T>;
}

export function createTtlCache<T>(
  ttlMs: number,
  now: () => number = Date.now,
): TtlCache<T> {
  const store = new Map<string, Entry<T>>();
  return {
    async getOrSet(key, producer) {
      const existing = store.get(key);
      if (existing && now() - existing.storedAt < ttlMs) {
        return existing.value;
      }
      const value = await producer();
      store.set(key, { value, storedAt: now() });
      return value;
    },
  };
}
