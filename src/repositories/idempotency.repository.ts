import { TransferResult } from "../types/transfer";

export interface IdempotencyRequestSnapshot {
  from_account: string;
  to_account: string;
  amount: number;
}

export interface IdempotencyRecord {
  idempotency_key: string;
  request: IdempotencyRequestSnapshot;
  result: TransferResult;
}

function cloneRecord(record: IdempotencyRecord): IdempotencyRecord {
  return {
    idempotency_key: record.idempotency_key,
    request: {
      from_account: record.request.from_account,
      to_account: record.request.to_account,
      amount: record.request.amount,
    },
    result: {
      from_account: record.result.from_account,
      to_account: record.result.to_account,
      amount: record.result.amount,
      sender_balance: record.result.sender_balance,
      receiver_balance: record.result.receiver_balance,
    },
  };
}

/**
 * In-memory store for completed transfer results keyed by idempotency_key.
 */
export class IdempotencyRepository {
  private readonly records: Map<string, IdempotencyRecord> = new Map();

  /**
   * Look up a previously stored idempotency record by key.
   */
  findByKey(idempotencyKey: string): IdempotencyRecord | undefined {
    const record = this.records.get(idempotencyKey);
    return record ? cloneRecord(record) : undefined;
  }

  /**
   * Persist a successful transfer result under its idempotency key.
   */
  save(
    idempotencyKey: string,
    request: IdempotencyRequestSnapshot,
    result: TransferResult
  ): IdempotencyRecord {
    if (
      typeof idempotencyKey !== "string" ||
      idempotencyKey.trim().length === 0
    ) {
      throw new Error("Idempotency key must be a non-empty string.");
    }

    if (this.records.has(idempotencyKey)) {
      throw new Error(
        `Idempotency key "${idempotencyKey}" has already been saved.`
      );
    }

    const record = cloneRecord({
      idempotency_key: idempotencyKey,
      request,
      result,
    });

    this.records.set(idempotencyKey, record);

    return cloneRecord(record);
  }

  /**
   * Clear all stored idempotency records.
   */
  reset(): void {
    this.records.clear();
  }
}

export const idempotencyRepository = new IdempotencyRepository();
