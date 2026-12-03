const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function normalizeLoginEmail(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const normalized = value.trim().toLowerCase();
  if (!normalized || normalized.length > 254) return null;
  return EMAIL_RE.test(normalized) ? normalized : null;
}

export interface IpRateLimiterOptions {
  windowMs: number;
  max: number;
  now?: () => number;
}

export interface IpRateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export function createIpRateLimiter({ windowMs, max, now = Date.now }: IpRateLimiterOptions) {
  const buckets = new Map<string, { count: number; resetAt: number }>();

  return function checkIpRateLimit(ipKey: string): IpRateLimitResult {
    const current = now();
    const bucket = buckets.get(ipKey);

    if (!bucket || bucket.resetAt <= current) {
      buckets.set(ipKey, { count: 1, resetAt: current + windowMs });
      if (buckets.size > 2000) {
        for (const [key, entry] of buckets) {
          if (entry.resetAt <= current) buckets.delete(key);
        }
      }
      return {
        allowed: true,
        remaining: Math.max(0, max - 1),
        retryAfterSeconds: Math.ceil(windowMs / 1000),
      };
    }

    const retryAfterSeconds = Math.max(1, Math.ceil((bucket.resetAt - current) / 1000));
    if (bucket.count >= max) {
      return { allowed: false, remaining: 0, retryAfterSeconds };
    }

    bucket.count += 1;
    return {
      allowed: true,
      remaining: Math.max(0, max - bucket.count),
      retryAfterSeconds,
    };
  };
}

export function getClientIpKey(headers: Headers): string {
  const cfIp = headers.get('cf-connecting-ip')?.trim();
  if (cfIp) return `ip:${cfIp}`;
  const forwarded = headers.get('x-forwarded-for') || '';
  const firstForwarded = forwarded.split(',')[0]?.trim();
  if (firstForwarded) return `ip:${firstForwarded}`;
  const realIp = headers.get('x-real-ip')?.trim();
  if (realIp) return `ip:${realIp}`;
  return 'ip:anonymous';
}
