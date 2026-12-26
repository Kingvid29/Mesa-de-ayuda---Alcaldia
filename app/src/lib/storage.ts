// Storage may be disabled, full, or contain an older malformed snapshot.
// Keep the current in-memory session usable and never erase a failed snapshot.
let lastWarning = '';
const damagedKeys = new Set<string>();
export function readPreference(key: string): string | null {
  try { return localStorage.getItem(key); } catch { return null; }
}
export function writePreference(key: string, value: string | null): void {
  try { if (value === null) localStorage.removeItem(key); else localStorage.setItem(key, value); }
  catch { window.dispatchEvent(new CustomEvent('helpdesk:storage-error')); }
}
export function readStoredValue<T>(key: string, fallback: T): T {
  try {
    const saved = localStorage.getItem(key);
    if (!saved) return fallback;
    const parsed = JSON.parse(saved);
    if (Array.isArray(fallback) && (!Array.isArray(parsed) || parsed.some(item => item === null || (fallback.length > 0 && typeof item !== typeof fallback[0])))) throw new Error('Invalid array');
    if (parsed === null || typeof parsed !== typeof fallback) throw new Error('Invalid snapshot');
    return parsed as T;
  } catch { damagedKeys.add(key); return fallback; }
}

export function persistValue(key: string, value: unknown): void {
  try {
    // Do not overwrite unreadable user data with the demonstration seed.
    if (damagedKeys.has(key)) throw new Error('Snapshot requires recovery');
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    if (lastWarning !== key) {
      lastWarning = key;
      window.dispatchEvent(new CustomEvent('helpdesk:storage-error'));
    }
  }
}
