/**
 * Every in-flight API request registers its AbortController here, so
 * signing out (or switching accounts) can cancel them all at once: no
 * stale response from the previous session lands in the next one, and
 * nothing hangs on a dead connection.
 */
const inflight = new Set<AbortController>()

export const track = (c: AbortController) => {
  inflight.add(c)
  return () => { inflight.delete(c) }
}

export const abortAll = () => {
  inflight.forEach(c => c.abort())
  inflight.clear()
}
