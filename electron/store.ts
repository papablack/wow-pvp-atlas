// Store implementation (localStorage-backed key-value store for renderer)
export const Store = {
  get(key: string) {
    try {
      const value = localStorage.getItem('store:' + key);
      return value ? JSON.parse(value) : undefined;
    } catch { return undefined; }
  },
  set(key: string, value: any) {
    try { localStorage.setItem('store:' + key, JSON.stringify(value)); } catch {}
  },
  delete(key: string) {
    try { localStorage.removeItem('store:' + key); } catch {}
  },
  clear() {
    try {
      Object.keys(localStorage).filter(k => k.startsWith('store:')).forEach(k => localStorage.removeItem(k));
    } catch {}
  },
  has(key: string) {
    try { return localStorage.getItem('store:' + key) !== null; } catch { return false; }
  }
};