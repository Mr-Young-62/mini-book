function readError(error: unknown): { code: string; message: string } {
  if (!error || typeof error !== 'object') return { code: '', message: '' };
  const code = 'code' in error ? String((error as { code?: unknown }).code ?? '') : '';
  const message = 'message' in error ? String((error as { message?: unknown }).message ?? '').toLowerCase() : '';
  return { code, message };
}

/**
 * True only when the error is about the `stock_count` column itself.
 *
 * Matching every `42703`/`PGRST204` used to hide unrelated schema errors (for
 * example a missing `item_name`) behind the "stock column pending" fallback.
 */
export function isMissingStockColumnError(error: unknown): boolean {
  const { code, message } = readError(error);
  const mentionsStockColumn = message.includes('stock_count') || message.includes('stock count');
  if (!mentionsStockColumn) return false;
  return code === '' || code === '42703' || code === 'PGRST204';
}

/** The atomic RPC raises P0001 with an "insufficient stock" message. */
export function isInsufficientStockRpcError(error: unknown): boolean {
  const { message } = readError(error);
  return message.includes('insufficient stock');
}

/** The atomic RPC raises P0002 when the book is missing or not owned. */
export function isBookNotFoundRpcError(error: unknown): boolean {
  const { code, message } = readError(error);
  return code === 'P0002' || message.includes('book not found or not owned');
}

export function isMissingLoansTableError(error: unknown): boolean {
  const { code, message } = readError(error);
  return (
    code === '42P01' ||
    code === 'PGRST205' ||
    (message.includes('loans') &&
      (message.includes('could not find the table') ||
        (message.includes('relation') && message.includes('does not exist'))))
  );
}

export function isMissingLoanRpcError(error: unknown): boolean {
  const { code, message } = readError(error);
  return (
    code === '42883' || // function does not exist
    code === 'PGRST202' || // function not found in schema cache
    (message.includes('create_loan_atomic') &&
      (message.includes('does not exist') ||
        message.includes('schema cache') ||
        message.includes('not found')))
  );
}
