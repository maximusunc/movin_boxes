// Per-player saves. Today this is localStorage; the Steam build swaps in a file-backed store
// (Steam Cloud) behind the same interface.
export interface Store {
  get<T>(key: string, fallback: T): T;
  set(key: string, value: unknown): void;
}

export const store: Store = {
  get(key, fallback) {
    try {
      const raw = localStorage.getItem("movin." + key);
      return raw === null ? fallback : (JSON.parse(raw) ?? fallback);  // a value cleared to null reads as unset
    } catch {
      return fallback;
    }
  },
  set(key, value) {
    try { localStorage.setItem("movin." + key, JSON.stringify(value)); } catch { /* storage unavailable */ }
  }
};
