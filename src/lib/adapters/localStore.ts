// Generic localStorage-backed store. Seeds from mock once.
const PREFIX = "gdu:";

export function read<T>(key: string, seed: T): T {
  if (typeof window === "undefined") return seed;
  const raw = localStorage.getItem(PREFIX + key);
  if (!raw) {
    localStorage.setItem(PREFIX + key, JSON.stringify(seed));
    return seed;
  }
  try {
    return JSON.parse(raw) as T;
  } catch {
    return seed;
  }
}

export function write<T>(key: string, value: T): T {
  if (typeof window !== "undefined") {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  }
  return value;
}

export function clearAll() {
  if (typeof window === "undefined") return;
  Object.keys(localStorage)
    .filter((k) => k.startsWith(PREFIX))
    .forEach((k) => localStorage.removeItem(k));
}
