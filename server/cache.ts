interface CacheEntry<T> {
  value: T;
  expiresAt: number;
  cachedAtUtc: string;
}

export class TtlCache {
  private store = new Map<string, CacheEntry<unknown>>();
  private maxEntries: number;

  constructor(maxEntries = 200) {
    this.maxEntries = maxEntries;
  }

  get<T>(key: string): { value: T; cachedAtUtc: string } | null {
    const entry = this.store.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      this.store.delete(key);
      return null;
    }
    return { value: entry.value as T, cachedAtUtc: entry.cachedAtUtc };
  }

  set<T>(key: string, value: T, ttlMs: number): string {
    if (this.store.size >= this.maxEntries) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey !== undefined) {
        this.store.delete(oldestKey);
      }
    }
    const nowIso = new Date().toISOString();
    this.store.set(key, {
      value,
      expiresAt: Date.now() + ttlMs,
      cachedAtUtc: nowIso,
    });
    return nowIso;
  }
}

export const sharedCache = new TtlCache(300);

export const HELIOSHIELD_HEADERS = {
  'User-Agent': 'HelioShield-AI/1.0 (Space-Weather Operational Decision Agent)',
  Accept: 'application/json',
};
