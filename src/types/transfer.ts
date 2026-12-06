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
