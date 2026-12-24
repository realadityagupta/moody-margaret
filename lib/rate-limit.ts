/**
 * Protects the Groq quota. Counts live in this server's memory, so they reset on restart and
 * each server instance counts separately. Use a shared store if this ever runs on many instances.
 */
const WINDOW_MS = 60_000;
export const PER_VISITOR = 40; // A spoken turn uses two requests, so this is far above normal use.
export const OVERALL = 120; // Also covers callers who fake their address to look like many visitors.

export function createLimiter(perVisitor = PER_VISITOR, overall = OVERALL) {
  let windowStart = -Infinity;
  let total = 0;
  const counts = new Map<string, number>();

  /** Returns 0 if the request may go ahead, or the number of seconds to wait. */
  return (visitor: string, now = Date.now()): number => {
    if (now - windowStart >= WINDOW_MS) {
      windowStart = now;
      total = 0;
      counts.clear();
    }
    const used = counts.get(visitor) ?? 0;
    if (used >= perVisitor || total >= overall) return Math.ceil((windowStart + WINDOW_MS - now) / 1000);
    counts.set(visitor, used + 1);
    total++;
    return 0;
  };
}

// Kept on globalThis so every route shares one count, even if they're bundled separately.
const shared = globalThis as typeof globalThis & { margaretLimiter?: ReturnType<typeof createLimiter> };

/** Returns a 429 response if this caller has sent too many requests, otherwise null. */
export function rateLimited(request: Request): Response | null {
  const limiter = (shared.margaretLimiter ??= createLimiter());
  const visitor = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
  const wait = limiter(visitor);
  if (wait === 0) return null;
  return Response.json({ error: "Too many requests. Wait a minute and try again." }, { status: 429, headers: { "Retry-After": String(wait) } });
}
