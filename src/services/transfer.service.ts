import {
  accountRepository,
  AccountRepository,
} from "../repositories/account.repository";
import { TransferRequest, TransferResult } from "../types/transfer";

export type TransferErrorCode =
  | "INVALID_AMOUNT"
  | "SAME_ACCOUNT"
  | "SENDER_NOT_FOUND"
  | "RECEIVER_NOT_FOUND"
  | "INSUFFICIENT_FUNDS"
  | "BALANCE_OVERFLOW";

/**
 * Domain error thrown when transfer business rules fail.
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
 * Coordinates transfer validation and balance updates across accounts.
 */
export class TransferService {
  constructor(private readonly accountRepository: AccountRepository) {}

  /**
   * Validate and execute a transfer between two distinct accounts.
   */
  transfer(request: TransferRequest): TransferResult {
    const { from_account, to_account, amount } = request;

    if (!Number.isSafeInteger(amount) || amount <= 0) {
      throw new TransferError(
        "INVALID_AMOUNT",
        "Transfer amount must be a positive safe integer."
      );
    }

    if (from_account === to_account) {
      throw new TransferError(
        "SAME_ACCOUNT",
        "Cannot transfer to the same account."
      );
    }

    const sender = this.accountRepository.findById(from_account);
    if (!sender) {
      throw new TransferError("SENDER_NOT_FOUND", "Sender account not found.");
    }

    const receiver = this.accountRepository.findById(to_account);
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

    const updatedSender = this.accountRepository.updateBalance(
      sender.id,
      newSenderBalance
    );
    const updatedReceiver = this.accountRepository.updateBalance(
      receiver.id,
      newReceiverBalance
    );

    if (!updatedSender || !updatedReceiver) {
      throw new Error("Failed to update account balances.");
    }

    return {
      from_account: sender.id,
      to_account: receiver.id,
      amount,
      sender_balance: updatedSender.balance,
      receiver_balance: updatedReceiver.balance,
    };
  }
}

export const transferService = new TransferService(accountRepository);
