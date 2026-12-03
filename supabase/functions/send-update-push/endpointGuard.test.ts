import { describe, expect, it } from 'vitest';
import { isAllowedPushEndpoint } from './endpointGuard';

describe('isAllowedPushEndpoint', () => {
  it('accepts official HTTPS push service endpoints', () => {
    expect(isAllowedPushEndpoint('https://fcm.googleapis.com/fcm/send/abc123')).toBe(true);
    expect(isAllowedPushEndpoint('https://updates.push.services.mozilla.com/wpush/v2/xyz')).toBe(true);
    expect(isAllowedPushEndpoint('https://wns2-bn2p.notify.windows.com/w/?token=abc')).toBe(true);
    expect(isAllowedPushEndpoint('https://web.push.apple.com/Q123456')).toBe(true);
    expect(isAllowedPushEndpoint('https://sg1.push.samsungosp.com/v1/send')).toBe(true);
  });

  it('rejects internal networks, non-HTTPS, lookalike domains, credentials, and custom ports', () => {
    expect(isAllowedPushEndpoint('http://169.254.169.254/latest/meta-data')).toBe(false);
    expect(isAllowedPushEndpoint('https://127.0.0.1/hook')).toBe(false);
    expect(isAllowedPushEndpoint('https://localhost:3000/hook')).toBe(false);
    expect(isAllowedPushEndpoint('http://fcm.googleapis.com/fcm/send/abc')).toBe(false);
    expect(isAllowedPushEndpoint('https://evil.example.com/fcm.googleapis.com')).toBe(false);
    expect(isAllowedPushEndpoint('https://fakefcm.googleapis.com/send')).toBe(false);
    expect(isAllowedPushEndpoint('https://user:pass@fcm.googleapis.com/fcm/send/abc')).toBe(false);
    expect(isAllowedPushEndpoint('https://fcm.googleapis.com:8443/fcm/send/abc')).toBe(false);
    expect(isAllowedPushEndpoint('')).toBe(false);
    expect(isAllowedPushEndpoint(null)).toBe(false);
  });
});
