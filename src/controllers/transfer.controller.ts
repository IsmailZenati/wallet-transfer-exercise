import { Request, Response } from "express";
import {
  TransferError,
  TransferErrorCode,
  transferService,
} from "../services/transfer.service";

const ERROR_STATUS_MAP: Record<TransferErrorCode, number> = {
  INVALID_AMOUNT: 400,
  INVALID_IDEMPOTENCY_KEY: 400,
  SAME_ACCOUNT: 400,
  BALANCE_OVERFLOW: 400,
  SENDER_NOT_FOUND: 404,
  RECEIVER_NOT_FOUND: 404,
  INSUFFICIENT_FUNDS: 409,
  IDEMPOTENCY_CONFLICT: 409,
};

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

/**
 * Handle POST /transfer requests by validating HTTP input shape and
 * delegating business rules and execution to TransferService.
 */
export function createTransfer(req: Request, res: Response): void {
  if (!isPlainObject(req.body)) {
    res.status(400).json({ error: "Request body must be a JSON object." });
    return;
  }

  const { from_account, to_account, amount, idempotency_key } = req.body;

  if (!isNonEmptyString(from_account)) {
    res.status(400).json({ error: "from_account must be a non-empty string." });
    return;
  }

  if (!isNonEmptyString(to_account)) {
    res.status(400).json({ error: "to_account must be a non-empty string." });
    return;
  }

  if (!isNonEmptyString(idempotency_key)) {
    res
      .status(400)
      .json({ error: "idempotency_key must be a non-empty string." });
    return;
  }

  if (typeof amount !== "number") {
    res.status(400).json({ error: "amount must be a number." });
    return;
  }

  try {
    const result = transferService.transfer({
      from_account,
      to_account,
      amount,
      idempotency_key,
    });

    res.status(200).json(result);
  } catch (error: unknown) {
    if (error instanceof TransferError) {
      const statusCode = ERROR_STATUS_MAP[error.code];
      res.status(statusCode).json({ error: error.message });
      return;
    }

    res.status(500).json({ error: "Internal server error." });
  }
}
