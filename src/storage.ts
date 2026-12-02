/** A localStorage key that never throws (private mode, blocked storage): the choice then lasts for this visit only. */
export const storageOf = (key: string) => ({
  get(): string | null {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set(v: string) {
    try {
      localStorage.setItem(key, v);
    } catch {
      /* keep for this visit only */
    }
  },
});
