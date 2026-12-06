import { AccountRepository } from "../src/repositories/account.repository";

describe("AccountRepository", () => {
  let repository: AccountRepository;

  beforeEach(() => {
    repository = new AccountRepository();
  });

  it("retrieves an existing account by ID", () => {
    const account = repository.findById("account-1");

    expect(account).toEqual({ id: "account-1", balance: 100000 });
  });

  it("returns undefined for a nonexistent account", () => {
    const account = repository.findById("nonexistent-account");

    expect(account).toBeUndefined();
  });

  it("retrieves all initial accounts", () => {
    const accounts = repository.findAll();

    expect(accounts).toEqual([
      { id: "account-1", balance: 100000 },
      { id: "account-2", balance: 50000 },
      { id: "account-3", balance: 0 },
    ]);
  });

  it("creates a new account", () => {
    const created = repository.create({ id: "account-4", balance: 25000 });

    expect(created).toEqual({ id: "account-4", balance: 25000 });
    expect(repository.findById("account-4")).toEqual({
      id: "account-4",
      balance: 25000,
    });
  });

  it("rejects duplicate account IDs", () => {
    expect(() =>
      repository.create({ id: "account-1", balance: 1000 })
    ).toThrow();
  });

  it("rejects empty account IDs", () => {
    expect(() => repository.create({ id: "", balance: 1000 })).toThrow();
    expect(() => repository.create({ id: "   ", balance: 1000 })).toThrow();
  });

  it("rejects negative initial balances", () => {
    expect(() =>
      repository.create({ id: "account-4", balance: -1 })
    ).toThrow();
  });

  it("rejects non-integer or unsafe initial balances", () => {
    expect(() =>
      repository.create({ id: "account-float", balance: 10.5 })
    ).toThrow();
    expect(() =>
      repository.create({ id: "account-nan", balance: Number.NaN })
    ).toThrow();
    expect(() =>
      repository.create({ id: "account-inf", balance: Number.POSITIVE_INFINITY })
    ).toThrow();
    expect(() =>
      repository.create({
        id: "account-unsafe",
        balance: Number.MAX_SAFE_INTEGER + 1,
      })
    ).toThrow();
  });

  it("updates an existing account's balance", () => {
    const updated = repository.updateBalance("account-2", 75000);

    expect(updated).toEqual({ id: "account-2", balance: 75000 });
    expect(repository.findById("account-2")).toEqual({
      id: "account-2",
      balance: 75000,
    });
  });

  it("returns undefined when updating a nonexistent account", () => {
    const updated = repository.updateBalance("nonexistent-account", 1000);

    expect(updated).toBeUndefined();
  });

  it("rejects negative and invalid updated balances", () => {
    expect(() => repository.updateBalance("account-1", -500)).toThrow();
    expect(() => repository.updateBalance("account-1", 12.34)).toThrow();
    expect(() =>
      repository.updateBalance("account-1", Number.MAX_SAFE_INTEGER + 1)
    ).toThrow();
    expect(repository.findById("account-1")).toEqual({
      id: "account-1",
      balance: 100000,
    });
  });

  it("does not allow external mutations of returned or input objects to modify stored data", () => {
    const inputAccount = { id: "account-4", balance: 1000 };
    const created = repository.create(inputAccount);
    inputAccount.balance = 999999;
    created.balance = 888888;

    const foundById = repository.findById("account-1");
    expect(foundById).toBeDefined();
    if (foundById) {
      foundById.balance = 0;
    }

    const allAccounts = repository.findAll();
    allAccounts[1].balance = 0;
    allAccounts.push({ id: "injected", balance: 123 });

    const updated = repository.updateBalance("account-3", 500);
    expect(updated).toBeDefined();
    if (updated) {
      updated.balance = 0;
    }

    expect(repository.findById("account-1")?.balance).toBe(100000);
    expect(repository.findById("account-2")?.balance).toBe(50000);
    expect(repository.findById("account-3")?.balance).toBe(500);
    expect(repository.findById("account-4")?.balance).toBe(1000);
    expect(repository.findAll()).toHaveLength(4);
  });
});
