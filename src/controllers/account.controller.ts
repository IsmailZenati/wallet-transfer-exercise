import { Request, Response } from "express";
import { accountRepository } from "../repositories/account.repository";

/**
 * Handle GET /accounts/:id by retrieving the account from the repository.
 */
export function getAccountById(
  req: Request<{ id: string }>,
  res: Response
): void {
  const account = accountRepository.findById(req.params.id);

  if (!account) {
    res.status(404).json({ error: "Account not found" });
    return;
  }

  res.status(200).json(account);
}
