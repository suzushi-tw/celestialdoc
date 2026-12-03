// Minimal in-memory fixed-window rate limiter.
// NOTE: state is per server instance. That is fine for a single node/container;
// use a shared store (Redis, Upstash, ...) if you run several replicas.
type Bucket = { count: number; reset: number };
const buckets = new Map<string, Bucket>();

function sweep(now: number) {
    if (buckets.size < 5000) return;
    buckets.forEach((b, k) => {
        if (b.reset <= now) buckets.delete(k);
    });
}

/** Count one event for `key`. Returns true if it is still within `limit` per `windowMs`. */
export function rateLimit(key: string, limit: number, windowMs: number): boolean {
    const now = Date.now();
    sweep(now);
    const b = buckets.get(key);
    if (!b || b.reset <= now) {
        buckets.set(key, { count: 1, reset: now + windowMs });
        return true;
    }
    b.count += 1;
    return b.count <= limit;
}

/** True if `key` already used up `limit` events in the current window (does not count). */
export function isRateLimited(key: string, limit: number): boolean {
    const b = buckets.get(key);
    return !!b && b.reset > Date.now() && b.count >= limit;
}

export function clientIp(req: Request): string {
    const fwd = req.headers.get("x-forwarded-for");
    if (fwd) return fwd.split(",")[0].trim();
    return req.headers.get("x-real-ip") || "unknown";
}
