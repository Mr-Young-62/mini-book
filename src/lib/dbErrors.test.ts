import { describe, expect, it } from 'vitest';
import {
  isBookNotFoundRpcError,
  isInsufficientStockRpcError,
  isMissingLoanRpcError,
  isMissingLoansTableError,
  isMissingStockColumnError,
} from './dbErrors';

describe('db error matchers', () => {
  it('only treats stock_count errors as a missing stock column', () => {
    expect(
      isMissingStockColumnError({
        code: '42703',
        message: 'column "stock_count" does not exist',
      }),
    ).toBe(true);
    expect(
      isMissingStockColumnError({
        code: 'PGRST204',
        message: "Could not find the 'stock_count' column of 'books' in the schema cache",
      }),
    ).toBe(true);
  });

  it('does not hide errors about other columns', () => {
    expect(
      isMissingStockColumnError({
        code: '42703',
        message: 'column "item_name" does not exist',
      }),
    ).toBe(false);
    expect(
      isMissingStockColumnError({
        code: 'PGRST204',
        message: "Could not find the 'borrowed_at' column of 'loans' in the schema cache",
      }),
    ).toBe(false);
  });

  it('detects insufficient stock from the RPC message', () => {
    expect(
      isInsufficientStockRpcError({
        code: 'P0001',
        message: 'insufficient stock for book 123',
      }),
    ).toBe(true);
    expect(
      isInsufficientStockRpcError({
        code: 'P0001',
        message: 'some unrelated raise',
      }),
    ).toBe(false);
  });

  it('detects book-not-found from code or message', () => {
    expect(isBookNotFoundRpcError({ code: 'P0002', message: 'anything' })).toBe(true);
    expect(
      isBookNotFoundRpcError({
        code: '',
        message: 'book not found or not owned by caller: 123',
      }),
    ).toBe(true);
    expect(
      isBookNotFoundRpcError({ code: 'P0001', message: 'insufficient stock' }),
    ).toBe(false);
  });

  it('detects a missing loans table or RPC', () => {
    expect(isMissingLoansTableError({ code: '42P01' })).toBe(true);
    expect(isMissingLoansTableError({ code: 'PGRST205' })).toBe(true);
    expect(
      isMissingLoansTableError({
        code: '',
        message: 'relation "public.loans" does not exist',
      }),
    ).toBe(true);
    expect(isMissingLoansTableError({ code: '42703', message: 'column x does not exist' })).toBe(false);
    expect(
      isMissingLoansTableError({
        code: '42703',
        message: 'column "loans.item_name" does not exist',
      }),
    ).toBe(false);

    expect(isMissingLoanRpcError({ code: '42883' })).toBe(true);
    expect(isMissingLoanRpcError({ code: 'PGRST202' })).toBe(true);
    expect(
      isMissingLoanRpcError({
        code: '',
        message: 'function public.create_loan_atomic does not exist',
      }),
    ).toBe(true);
    expect(
      isMissingLoanRpcError({ code: 'P0001', message: 'insufficient stock' }),
    ).toBe(false);
  });
});
