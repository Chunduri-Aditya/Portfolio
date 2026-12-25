/**
 * Which projects this visitor has looked at, kept in the browser.
 *
 * Two places write here: the world, when a building is opened, and a case
 * study page, when it is read. So a visitor who reads a case study from a
 * link has seen that project too, whether or not they ever drove to it.
 */
const SEEN_KEY = "portfolio.world.seen";

export function readSeen(known: readonly string[]): Set<string> {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(SEEN_KEY) ?? "[]");
    // Only ids that still exist: a project can be renamed between two visits.
    return new Set(Array.isArray(stored) ? stored.filter((id): id is string => known.includes(id as string)) : []);
  } catch {
    return new Set();
  }
}

export function writeSeen(seen: Set<string>): void {
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify([...seen]));
  } catch {
    // Private windows may refuse storage. The game still works for this visit.
  }
}

/** Add one project, keeping whatever was there. */
export function markSeen(id: string): void {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(SEEN_KEY) ?? "[]");
    const ids = new Set(Array.isArray(stored) ? (stored as string[]) : []);
    if (ids.has(id)) return;
    ids.add(id);
    localStorage.setItem(SEEN_KEY, JSON.stringify([...ids]));
  } catch {
    // Nothing to do: see writeSeen.
  }
}
