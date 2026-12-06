/**
 * Represents a wallet account.
 * Balances are stored in integer currency units (for example, cents).
 */
export interface Account {
  id: string;
  balance: number;
}
