/**
 * A small in-memory store for answers that never change (a place's country, whether an old photo has a small copy),
 * so repeat page loads on the same server skip the lookup. Oldest entries drop out past `max`.
 */
export function memo<V>(max = 2000) {
  const map = new Map<string, V>();
  return {
    get: (k: string) => map.get(k),
    has: (k: string) => map.has(k),
    set(k: string, v: V) {
      if (map.size >= max) map.delete(map.keys().next().value!);
      map.set(k, v);
      return v;
    },
  };
}
