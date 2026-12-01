/**
 * Storage object paths for book covers.
 *
 * Covers are stored per user (`<uid>/<id>-<isbn>.jpg`) so the bucket policy can
 * restrict writes to the signed-in owner without trusting the client.
 */
export function buildCoverObjectPath(
  userId: string,
  isbn13: string,
  id: string,
  extension = 'jpg',
): string {
  const safeUser = String(userId ?? '').trim().replace(/[^a-zA-Z0-9-]/g, '');
  if (!safeUser) throw new Error('Cover upload requires a signed-in user.');

  const safeIsbn = String(isbn13 ?? '').replace(/[^0-9Xx]/g, '') || 'unknown';
  const safeId = String(id ?? '').replace(/[^a-zA-Z0-9-]/g, '') || 'cover';
  const safeExtension = String(extension ?? '').replace(/[^a-z0-9]/gi, '').toLowerCase() || 'jpg';

  return `${safeUser}/${safeId}-${safeIsbn}.${safeExtension}`;
}
