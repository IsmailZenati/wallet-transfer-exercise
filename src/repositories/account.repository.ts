import { Account } from "../types/account";
import { TransferError, TransferResult } from "../types/transfer";

const DEFAULT_INITIAL_ACCOUNTS: readonly Account[] = [
  { id: "account-1", balance: 100000 },
  { id: "account-2", balance: 50000 },
  { id: "account-3", balance: 0 },
];

function cloneAccount(account: Account): Account {
  return {
    id: account.id,
    balance: account.balance,
  };
}

function validateBalance(balance: number): void {
  if (!Number.isSafeInteger(balance) || balance < 0) {
    throw new Error("Balance must be a non-negative safe integer.");
  }
}

/**
 * In-memory storage for wallet accounts backed by a private Map.
 * Returns independent copies so external mutations cannot alter stored state.
 */
export class AccountRepository {
  private readonly accounts: Map<string, Account> = new Map();

  constructor(initialAccounts: readonly Account[] = DEFAULT_INITIAL_ACCOUNTS) {
    this.reset(initialAccounts);
  }

  /**
   * Reset stored accounts back to the initial accounts.
   */
  reset(initialAccounts: readonly Account[] = DEFAULT_INITIAL_ACCOUNTS): void {
    this.accounts.clear();
    for (const account of initialAccounts) {
      this.create(account);
    }
  }

  /**
   * Find an account by ID, returning a copy if found or undefined otherwise.
   */
  findById(id: string): Account | undefined {
    const account = this.accounts.get(id);
    return account ? cloneAccount(account) : undefined;
  }

  /**
   * Return copies of all stored accounts.
   */
  findAll(): Account[] {
    return Array.from(this.accounts.values(), cloneAccount);
  }

  /**
   * Create a new account after validating its ID and initial balance.
   */
  create(account: Account): Account {
    if (typeof account.id !== "string" || account.id.trim().length === 0) {
      throw new Error("Account ID must be a non-empty string.");
    }

    if (this.accounts.has(account.id)) {
      throw new Error(`Account with ID "${account.id}" already exists.`);
    }

    validateBalance(account.balance);

    const storedAccount = cloneAccount(account);
    this.accounts.set(storedAccount.id, storedAccount);

    return cloneAccount(storedAccount);
  }

  /**
   * Update an existing account's balance, returning the updated copy or undefined if not found.
   */
  updateBalance(id: string, balance: number): Account | undefined {
    validateBalance(balance);

    const existingAccount = this.accounts.get(id);
    if (!existingAccount) {
      return undefined;
    }

    const updatedAccount: Account = {
      id: existingAccount.id,
      balance,
    };

    this.accounts.set(id, updatedAccount);

    return cloneAccount(updatedAccount);
  }

  /**
   * Atomically validate and transfer an amount between two distinct accounts.
   * All validations and calculations complete before either balance is modified.
   */
  transferBalance(
    fromAccountId: string,
    toAccountId: string,
    amount: number
  ): TransferResult {
    if (!Number.isSafeInteger(amount) || amount <= 0) {
      throw new TransferError(
        "INVALID_AMOUNT",
        "Transfer amount must be a positive safe integer."
      );
    }

    if (fromAccountId === toAccountId) {
      throw new TransferError(
        "SAME_ACCOUNT",
        "Cannot transfer to the same account."
      );
    }

    const sender = this.accounts.get(fromAccountId);
    if (!sender) {
      throw new TransferError("SENDER_NOT_FOUND", "Sender account not found.");
    }

    const receiver = this.accounts.get(toAccountId);
    if (!receiver) {
      throw new TransferError(
        "RECEIVER_NOT_FOUND",
        "Receiver account not found."
      );
    }

    if (sender.balance < amount) {
      throw new TransferError("INSUFFICIENT_FUNDS", "Insufficient funds.");
    }

    const newSenderBalance = sender.balance - amount;
    if (receiver.balance > Number.MAX_SAFE_INTEGER - amount) {
      throw new TransferError(
        "BALANCE_OVERFLOW",
        "Receiver balance would exceed the maximum safe integer."
      );
    }
    const newReceiverBalance = receiver.balance + amount;

    if (
      !Number.isSafeInteger(newSenderBalance) ||
      newSenderBalance < 0 ||
      !Number.isSafeInteger(newReceiverBalance) ||
      newReceiverBalance < 0
    ) {
      throw new TransferError(
        "BALANCE_OVERFLOW",
        "Resulting account balances must be non-negative safe integers."
      );
    }

    const updatedSender: Account = {
      id: sender.id,
      balance: newSenderBalance,
    };
    const updatedReceiver: Account = {
      id: receiver.id,
      balance: newReceiverBalance,
    };

    this.accounts.set(sender.id, updatedSender);
    this.accounts.set(receiver.id, updatedReceiver);

    return {
      from_account: updatedSender.id,
      to_account: updatedReceiver.id,
      amount,
      sender_balance: updatedSender.balance,
      receiver_balance: updatedReceiver.balance,
    };
  }
}

export const accountRepository = new AccountRepository();
