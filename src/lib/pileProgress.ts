/**
 * How far into a pile the players are. The saved ids are per deck and hold cards of every depth, so
 * they are counted against the cards the depth filter shows (the pool); their number alone says nothing.
 */
type Card = { id: string };

export function playedCount(pool: readonly Card[], playedIds: readonly string[]): number {
  const played = new Set(playedIds);
  return pool.filter((q) => played.has(q.id)).length;
}

/** True when every card of the pool has been played (never for an empty pool) */
export function pileDone(pool: readonly Card[], playedIds: readonly string[]): boolean {
  return pool.length > 0 && playedCount(pool, playedIds) === pool.length;
}

/** The ids to go on from when a deck is opened: a pile that was played through starts over */
export function resumeIds(pool: readonly Card[], savedIds: string[]): string[] {
  return pileDone(pool, savedIds) ? [] : savedIds;
}

/** A random card of the pool that is not in excludeIds; null when none is left */
export function drawCard<T extends Card>(pool: readonly T[], excludeIds: readonly string[] = []): T | null {
  const left = pool.filter((q) => !excludeIds.includes(q.id));
  return left.length > 0 ? left[Math.floor(Math.random() * left.length)] : null;
}
