/**
 * Input payload for executing a wallet-to-wallet transfer.
 */
export interface TransferRequest {
  from_account: string;
  to_account: string;
  amount: number;
  idempotency_key: string;
}

/**
 * Result returned after a successful wallet-to-wallet transfer.
 */
export interface TransferResult {
  from_account: string;
  to_account: string;
  amount: number;
  sender_balance: number;
  receiver_balance: number;
}

export type TransferErrorCode =
  | "INVALID_AMOUNT"
  | "INVALID_IDEMPOTENCY_KEY"
  | "SAME_ACCOUNT"
  | "SENDER_NOT_FOUND"
  | "RECEIVER_NOT_FOUND"
  | "INSUFFICIENT_FUNDS"
  | "BALANCE_OVERFLOW"
  | "IDEMPOTENCY_CONFLICT";

/**
 * Domain error thrown when transfer validation or execution fails.
 */
export class TransferError extends Error {
  readonly code: TransferErrorCode;

  constructor(code: TransferErrorCode, message: string) {
    super(message);
    this.name = "TransferError";
    this.code = code;
  }
}

/**
 * Error thrown when an idempotency key is reused with different transfer parameters.
 */
export class IdempotencyConflictError extends TransferError {
  constructor(
    message = "Idempotency key already used with a different request"
  ) {
    super("IDEMPOTENCY_CONFLICT", message);
    this.name = "IdempotencyConflictError";
  }
}
