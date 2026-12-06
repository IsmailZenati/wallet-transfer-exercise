import {
  accountRepository,
  AccountRepository,
} from "../repositories/account.repository";
import {
  idempotencyRepository,
  IdempotencyRepository,
} from "../repositories/idempotency.repository";
import {
  IdempotencyConflictError,
  TransferError,
  TransferErrorCode,
  TransferRequest,
  TransferResult,
} from "../types/transfer";

export { IdempotencyConflictError, TransferError, TransferErrorCode };

/**
 * Coordinates idempotent transfer execution by checking idempotency keys
 * and delegating atomic balance updates to the AccountRepository.
 */
export class TransferService {
  constructor(
    private readonly accountRepository: AccountRepository,
    private readonly idempotencyRepository: IdempotencyRepository
  ) {}

  /**
   * Validate idempotency, execute an atomic transfer if new, and cache
   * only successful transfer results synchronously.
   */
  transfer(request: TransferRequest): TransferResult {
    const { from_account, to_account, amount, idempotency_key } = request;

    if (
      typeof idempotency_key !== "string" ||
      idempotency_key.trim().length === 0
    ) {
      throw new TransferError(
        "INVALID_IDEMPOTENCY_KEY",
        "Idempotency key must be a non-empty string."
      );
    }

    const existingRecord = this.idempotencyRepository.findByKey(idempotency_key);
    if (existingRecord) {
      const isIdenticalRequest =
        existingRecord.request.from_account === from_account &&
        existingRecord.request.to_account === to_account &&
        existingRecord.request.amount === amount;

      if (isIdenticalRequest) {
        return existingRecord.result;
      }

      throw new IdempotencyConflictError();
    }

    const result = this.accountRepository.transferBalance(
      from_account,
      to_account,
      amount
    );

    this.idempotencyRepository.save(
      idempotency_key,
      { from_account, to_account, amount },
      result
    );

    return result;
  }
}

export const transferService = new TransferService(
  accountRepository,
  idempotencyRepository
);
