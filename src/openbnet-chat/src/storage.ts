// Saved settings. localStorage in a browser; a Map when it isn't there (tests, private modes that throw).
// Capacitor can swap this for Preferences behind the same functions.

const memory = new Map<string, string>();
const PREFIX = 'openbnet-chat:';

function store(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

export function load<T>(key: string, fallback: T): T {
  let raw: string | null | undefined;
  try {
    raw = store()?.getItem(PREFIX + key);
  } catch {
    raw = null;
  }
  raw ??= memory.get(key) ?? null;
  if (raw === null) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function save(key: string, value: unknown): void {
  const raw = JSON.stringify(value);
  memory.set(key, raw);
  try {
    store()?.setItem(PREFIX + key, raw);
  } catch {
    /* full or blocked: memory keeps it for this visit */
  }
}

export function remove(key: string): void {
  memory.delete(key);
  try {
    store()?.removeItem(PREFIX + key);
  } catch {
    /* blocked */
  }
}

/** For tests. */
export function clearAll(): void {
  memory.clear();
}
