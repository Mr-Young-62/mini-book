/**
 * UUID v4 helper that also works where `crypto.randomUUID()` is missing.
 *
 * `crypto.randomUUID()` is a SecureContext-only API and only exists on newer
 * engines. On some Android WebViews (and non-secure origins) it is `undefined`,
 * which broke "save book" with `crypto.randomUUID is not a function`.
 * `crypto.getRandomValues()` is available far more widely, so build an
 * RFC 4122 v4 UUID from random bytes and only use `Math.random` as a last
 * resort (e.g. very old WebViews without any Web Crypto support).
 */

const UUID_V4_TEMPLATE = 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx';

function formatUuidFromBytes(bytes: Uint8Array): string {
  // Set version (4) and variant (10xx) bits.
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;

  let hex = '';
  for (let i = 0; i < bytes.length; i += 1) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }

  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function createId(): string {
  const webCrypto =
    typeof globalThis !== 'undefined' && globalThis.crypto ? globalThis.crypto : undefined;

  if (webCrypto && typeof webCrypto.randomUUID === 'function') {
    try {
      return webCrypto.randomUUID();
    } catch {
      // Some WebViews expose the method but throw when it is called.
    }
  }

  if (webCrypto && typeof webCrypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(16);
    webCrypto.getRandomValues(bytes);
    return formatUuidFromBytes(bytes);
  }

  return UUID_V4_TEMPLATE.replace(/[xy]/g, (char) => {
    const random = (Math.random() * 16) | 0;
    const value = char === 'x' ? random : (random & 0x3) | 0x8;
    return value.toString(16);
  });
}
