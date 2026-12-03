import { describe, expect, it } from 'vitest';
import { createIpRateLimiter, getClientIpKey, normalizeLoginEmail } from './emailCheck';

describe('normalizeLoginEmail', () => {
  it('normalizes valid emails and rejects invalid or oversized inputs', () => {
    expect(normalizeLoginEmail('  Admin@Example.COM  ')).toBe('admin@example.com');
    expect(normalizeLoginEmail('not-an-email')).toBeNull();
    expect(normalizeLoginEmail('missing@domain')).toBeNull();
    expect(normalizeLoginEmail('')).toBeNull();
    expect(normalizeLoginEmail(null)).toBeNull();
    expect(normalizeLoginEmail(`${'a'.repeat(250)}@b.com`)).toBeNull();
  });
});

describe('createIpRateLimiter', () => {
  it('enforces per-IP caps and resets after the window expires', () => {
    let clock = 1_000;
    const check = createIpRateLimiter({ windowMs: 60_000, max: 3, now: () => clock });

    expect(check('ip:1.1.1.1').allowed).toBe(true);
    expect(check('ip:1.1.1.1').allowed).toBe(true);
    expect(check('ip:1.1.1.1').allowed).toBe(true);
    const blocked = check('ip:1.1.1.1');
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBe(60);

    // Other IP remains isolated
    expect(check('ip:2.2.2.2').allowed).toBe(true);

    // Window expires
    clock += 60_001;
    expect(check('ip:1.1.1.1').allowed).toBe(true);
  });

  it('extracts IP keys cleanly from proxy headers', () => {
    const headers = new Headers({ 'x-forwarded-for': '203.0.113.5, 10.0.0.1' });
    expect(getClientIpKey(headers)).toBe('ip:203.0.113.5');
    expect(getClientIpKey(new Headers({ 'cf-connecting-ip': '198.51.100.7' }))).toBe(
      'ip:198.51.100.7',
    );
    expect(getClientIpKey(new Headers())).toBe('ip:anonymous');
  });
});
