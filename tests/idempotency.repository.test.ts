import { IdempotencyRepository } from "../src/repositories/idempotency.repository";

describe("IdempotencyRepository", () => {
  let repository: IdempotencyRepository;

  beforeEach(() => {
    repository = new IdempotencyRepository();
  });

  it("saves and retrieves an idempotency record by key", () => {
    const saved = repository.save(
      "tx-100",
      { from_account: "account-1", to_account: "account-2", amount: 5000 },
      {
        from_account: "account-1",
        to_account: "account-2",
        amount: 5000,
        sender_balance: 95000,
        receiver_balance: 55000,
      }
    );

    expect(saved).toEqual({
      idempotency_key: "tx-100",
      request: {
        from_account: "account-1",
        to_account: "account-2",
        amount: 5000,
      },
      result: {
        from_account: "account-1",
        to_account: "account-2",
        amount: 5000,
        sender_balance: 95000,
        receiver_balance: 55000,
      },
    });
    expect(repository.findByKey("tx-100")).toEqual(saved);
  });

  it("returns undefined for an unknown idempotency key", () => {
    expect(repository.findByKey("missing-key")).toBeUndefined();
  });

  it("rejects empty idempotency keys when saving", () => {
    const request = {
      from_account: "account-1",
      to_account: "account-2",
      amount: 1000,
    };
    const result = {
      from_account: "account-1",
      to_account: "account-2",
      amount: 1000,
      sender_balance: 99000,
      receiver_balance: 51000,
    };

    expect(() => repository.save("", request, result)).toThrow();
    expect(() => repository.save("   ", request, result)).toThrow();
  });

  it("rejects overwriting an existing idempotency key", () => {
    const request = {
      from_account: "account-1",
      to_account: "account-2",
      amount: 1000,
    };
    const result = {
      from_account: "account-1",
      to_account: "account-2",
      amount: 1000,
      sender_balance: 99000,
      receiver_balance: 51000,
    };

    repository.save("tx-dup", request, result);

    expect(() => repository.save("tx-dup", request, result)).toThrow();
  });

  it("returns defensive copies so external mutations cannot alter stored records", () => {
    const request = {
      from_account: "account-1",
      to_account: "account-2",
      amount: 1000,
    };
    const result = {
      from_account: "account-1",
      to_account: "account-2",
      amount: 1000,
      sender_balance: 99000,
      receiver_balance: 51000,
    };

    const saved = repository.save("tx-copy", request, result);
    request.amount = 999999;
    result.sender_balance = 0;
    saved.request.amount = 888888;
    saved.result.receiver_balance = 0;

    const loaded = repository.findByKey("tx-copy");
    expect(loaded).toBeDefined();
    if (loaded) {
      loaded.request.from_account = "hacked";
      loaded.result.amount = 0;
    }

    expect(repository.findByKey("tx-copy")).toEqual({
      idempotency_key: "tx-copy",
      request: {
        from_account: "account-1",
        to_account: "account-2",
        amount: 1000,
      },
      result: {
        from_account: "account-1",
        to_account: "account-2",
        amount: 1000,
        sender_balance: 99000,
        receiver_balance: 51000,
      },
    });
  });

  it("clears all stored records on reset", () => {
    repository.save(
      "tx-reset",
      { from_account: "account-1", to_account: "account-2", amount: 1000 },
      {
        from_account: "account-1",
        to_account: "account-2",
        amount: 1000,
        sender_balance: 99000,
        receiver_balance: 51000,
      }
    );

    repository.reset();

    expect(repository.findByKey("tx-reset")).toBeUndefined();
  });
});
