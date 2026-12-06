import { AccountRepository } from "../src/repositories/account.repository";
import { TransferError, TransferService } from "../src/services/transfer.service";

describe("TransferService", () => {
  let repository: AccountRepository;
  let transferService: TransferService;

  beforeEach(() => {
    repository = new AccountRepository([
      { id: "account-1", balance: 100000 },
      { id: "account-2", balance: 50000 },
      { id: "account-3", balance: 0 },
    ]);
    transferService = new TransferService(repository);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe("successful transfers", () => {
    it("transfers 10000 units from account-1 to account-2 and updates both balances", () => {
      const result = transferService.transfer({
        from_account: "account-1",
        to_account: "account-2",
        amount: 10000,
        idempotency_key: "key-1",
      });

      expect(result).toEqual({
        from_account: "account-1",
        to_account: "account-2",
        amount: 10000,
        sender_balance: 90000,
        receiver_balance: 60000,
      });
      expect(repository.findById("account-1")?.balance).toBe(90000);
      expect(repository.findById("account-2")?.balance).toBe(60000);
    });

    it("delegates the balance update to repository.transferBalance without calling updateBalance", () => {
      const transferBalanceSpy = jest.spyOn(repository, "transferBalance");
      const updateBalanceSpy = jest.spyOn(repository, "updateBalance");

      const result = transferService.transfer({
        from_account: "account-1",
        to_account: "account-2",
        amount: 10000,
        idempotency_key: "key-delegate",
      });

      expect(transferBalanceSpy).toHaveBeenCalledTimes(1);
      expect(transferBalanceSpy).toHaveBeenCalledWith(
        "account-1",
        "account-2",
        10000
      );
      expect(updateBalanceSpy).not.toHaveBeenCalled();
      expect(result.sender_balance).toBe(90000);
      expect(result.receiver_balance).toBe(60000);
    });
  });

  describe("invalid amounts", () => {
    it("rejects zero amount", () => {
      expect(() =>
        transferService.transfer({
          from_account: "account-1",
          to_account: "account-2",
          amount: 0,
          idempotency_key: "key-zero",
        })
      ).toThrow(TransferError);

      expect(repository.findById("account-1")?.balance).toBe(100000);
      expect(repository.findById("account-2")?.balance).toBe(50000);
    });

    it("rejects negative amounts", () => {
      expect(() =>
        transferService.transfer({
          from_account: "account-1",
          to_account: "account-2",
          amount: -500,
          idempotency_key: "key-negative",
        })
      ).toThrow(TransferError);

      expect(repository.findById("account-1")?.balance).toBe(100000);
      expect(repository.findById("account-2")?.balance).toBe(50000);
    });

    it("rejects decimal amounts", () => {
      expect(() =>
        transferService.transfer({
          from_account: "account-1",
          to_account: "account-2",
          amount: 10.5,
          idempotency_key: "key-decimal",
        })
      ).toThrow(TransferError);

      expect(repository.findById("account-1")?.balance).toBe(100000);
      expect(repository.findById("account-2")?.balance).toBe(50000);
    });

    it("rejects unsafe integer, NaN, and Infinity amounts", () => {
      for (const invalidAmount of [
        Number.MAX_SAFE_INTEGER + 1,
        Number.NaN,
        Number.POSITIVE_INFINITY,
      ]) {
        expect(() =>
          transferService.transfer({
            from_account: "account-1",
            to_account: "account-2",
            amount: invalidAmount,
            idempotency_key: "key-unsafe",
          })
        ).toThrow(TransferError);
      }

      expect(repository.findById("account-1")?.balance).toBe(100000);
      expect(repository.findById("account-2")?.balance).toBe(50000);
    });
  });

  describe("invalid accounts", () => {
    it("rejects nonexistent sender", () => {
      expect(() =>
        transferService.transfer({
          from_account: "missing-sender",
          to_account: "account-2",
          amount: 1000,
          idempotency_key: "key-missing-sender",
        })
      ).toThrow("Sender account not found.");

      expect(repository.findById("account-2")?.balance).toBe(50000);
    });

    it("rejects nonexistent receiver", () => {
      expect(() =>
        transferService.transfer({
          from_account: "account-1",
          to_account: "missing-receiver",
          amount: 1000,
          idempotency_key: "key-missing-receiver",
        })
      ).toThrow("Receiver account not found.");

      expect(repository.findById("account-1")?.balance).toBe(100000);
    });

    it("rejects transfers between the same account", () => {
      expect(() =>
        transferService.transfer({
          from_account: "account-1",
          to_account: "account-1",
          amount: 1000,
          idempotency_key: "key-same-account",
        })
      ).toThrow("Cannot transfer to the same account.");

      expect(repository.findById("account-1")?.balance).toBe(100000);
    });
  });

  describe("balance validation", () => {
    it("rejects insufficient funds and leaves balances unchanged", () => {
      expect(() =>
        transferService.transfer({
          from_account: "account-1",
          to_account: "account-2",
          amount: 100001,
          idempotency_key: "key-overdraft",
        })
      ).toThrow("Insufficient funds.");

      expect(repository.findById("account-1")?.balance).toBe(100000);
      expect(repository.findById("account-2")?.balance).toBe(50000);
    });

    it("rejects receiver balance overflow and leaves both balances unchanged", () => {
      const overflowRepo = new AccountRepository([
        { id: "sender", balance: 100 },
        { id: "receiver", balance: Number.MAX_SAFE_INTEGER - 50 },
      ]);
      const service = new TransferService(overflowRepo);

      expect(() =>
        service.transfer({
          from_account: "sender",
          to_account: "receiver",
          amount: 100,
          idempotency_key: "key-overflow",
        })
      ).toThrow("Receiver balance would exceed the maximum safe integer.");

      expect(overflowRepo.findById("sender")?.balance).toBe(100);
      expect(overflowRepo.findById("receiver")?.balance).toBe(
        Number.MAX_SAFE_INTEGER - 50
      );
    });
  });
});
