import {
  accountRepository,
  AccountRepository,
} from "../repositories/account.repository";
import {
  TransferError,
  TransferErrorCode,
  TransferRequest,
  TransferResult,
} from "../types/transfer";

export { TransferError, TransferErrorCode };

/**
 * Coordinates transfer execution by delegating atomic balance updates
 * to the AccountRepository.
 */
export class TransferService {
  constructor(private readonly accountRepository: AccountRepository) {}

  /**
   * Execute a transfer between two distinct accounts atomically.
   */
  transfer(request: TransferRequest): TransferResult {
    return this.accountRepository.transferBalance(
      request.from_account,
      request.to_account,
      request.amount
    );
  }
}

export const transferService = new TransferService(accountRepository);
