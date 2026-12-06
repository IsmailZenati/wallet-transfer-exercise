import request from "supertest";
import app from "../src/app";
import { accountRepository } from "../src/repositories/account.repository";
import { idempotencyRepository } from "../src/repositories/idempotency.repository";
import { transferService } from "../src/services/transfer.service";

describe("POST /transfer", () => {
  beforeEach(() => {
    accountRepository.reset();
    idempotencyRepository.reset();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe("successful transfers", () => {
    it("executes a valid transfer, returns HTTP 200 with details, and updates both account balances", async () => {
      const response = await request(app).post("/transfer").send({
        from_account: "account-1",
        to_account: "account-2",
        amount: 25000,
        idempotency_key: "tx-001",
      });

      expect(response.status).toBe(200);
      expect(response.body).toEqual({
        from_account: "account-1",
        to_account: "account-2",
        amount: 25000,
        sender_balance: 75000,
        receiver_balance: 75000,
      });

      expect(accountRepository.findById("account-1")?.balance).toBe(75000);
      expect(accountRepository.findById("account-2")?.balance).toBe(75000);
    });
  });

  describe("invalid requests", () => {
    it("returns 400 when the request body is missing", async () => {
      const response = await request(app).post("/transfer");

      expect(response.status).toBe(400);
      expect(response.body).toEqual({
        error: expect.any(String),
      });
    });

    it("returns 400 when malformed JSON is sent", async () => {
      const response = await request(app)
        .post("/transfer")
        .set("Content-Type", "application/json")
        .send("{invalid-json");

      expect(response.status).toBe(400);
      expect(response.body).toEqual({
        error: expect.any(String),
      });
    });

    it("returns 400 when required fields are missing", async () => {
      const payloads = [
        { to_account: "account-2", amount: 100, idempotency_key: "k1" },
        { from_account: "account-1", amount: 100, idempotency_key: "k2" },
        {
          from_account: "account-1",
          to_account: "account-2",
          idempotency_key: "k3",
        },
      ];

      for (const payload of payloads) {
        const response = await request(app).post("/transfer").send(payload);
        expect(response.status).toBe(400);
        expect(response.body).toEqual({ error: expect.any(String) });
      }
    });

    it("returns 400 when account IDs are empty", async () => {
      for (const payload of [
        {
          from_account: "",
          to_account: "account-2",
          amount: 100,
          idempotency_key: "k1",
        },
        {
          from_account: "account-1",
          to_account: "   ",
          amount: 100,
          idempotency_key: "k2",
        },
      ]) {
        const response = await request(app).post("/transfer").send(payload);
        expect(response.status).toBe(400);
        expect(response.body).toEqual({ error: expect.any(String) });
      }
    });

    it("returns 400 when idempotency_key is missing or empty", async () => {
      for (const payload of [
        { from_account: "account-1", to_account: "account-2", amount: 100 },
        {
          from_account: "account-1",
          to_account: "account-2",
          amount: 100,
          idempotency_key: "",
        },
      ]) {
        const response = await request(app).post("/transfer").send(payload);
        expect(response.status).toBe(400);
        expect(response.body).toEqual({ error: expect.any(String) });
      }
    });

    it("returns 400 for invalid amount types", async () => {
      for (const invalidAmount of ["100", null, true]) {
        const response = await request(app).post("/transfer").send({
          from_account: "account-1",
          to_account: "account-2",
          amount: invalidAmount,
          idempotency_key: "k-type",
        });
        expect(response.status).toBe(400);
        expect(response.body).toEqual({ error: expect.any(String) });
      }
    });

    it("returns 400 for zero, negative, and decimal amounts and leaves balances unchanged", async () => {
      for (const invalidAmount of [0, -100, 12.34]) {
        const response = await request(app).post("/transfer").send({
          from_account: "account-1",
          to_account: "account-2",
          amount: invalidAmount,
          idempotency_key: "k-num",
        });
        expect(response.status).toBe(400);
        expect(response.body).toEqual({ error: expect.any(String) });
      }

      expect(accountRepository.findById("account-1")?.balance).toBe(100000);
      expect(accountRepository.findById("account-2")?.balance).toBe(50000);
    });
  });

  describe("business errors", () => {
    it("returns 404 when the sender account does not exist", async () => {
      const response = await request(app).post("/transfer").send({
        from_account: "unknown-sender",
        to_account: "account-2",
        amount: 1000,
        idempotency_key: "k-missing-sender",
      });

      expect(response.status).toBe(404);
      expect(response.body).toEqual({ error: "Sender account not found." });
      expect(accountRepository.findById("account-2")?.balance).toBe(50000);
    });

    it("returns 404 when the receiver account does not exist", async () => {
      const response = await request(app).post("/transfer").send({
        from_account: "account-1",
        to_account: "unknown-receiver",
        amount: 1000,
        idempotency_key: "k-missing-receiver",
      });

      expect(response.status).toBe(404);
      expect(response.body).toEqual({ error: "Receiver account not found." });
      expect(accountRepository.findById("account-1")?.balance).toBe(100000);
    });

    it("returns 400 when sender and receiver are the same account", async () => {
      const response = await request(app).post("/transfer").send({
        from_account: "account-1",
        to_account: "account-1",
        amount: 1000,
        idempotency_key: "k-same",
      });

      expect(response.status).toBe(400);
      expect(response.body).toEqual({
        error: "Cannot transfer to the same account.",
      });
      expect(accountRepository.findById("account-1")?.balance).toBe(100000);
    });

    it("returns 409 for insufficient funds and leaves balances unchanged", async () => {
      const response = await request(app).post("/transfer").send({
        from_account: "account-1",
        to_account: "account-2",
        amount: 100001,
        idempotency_key: "k-overdraft",
      });

      expect(response.status).toBe(409);
      expect(response.body).toEqual({ error: "Insufficient funds." });
      expect(accountRepository.findById("account-1")?.balance).toBe(100000);
      expect(accountRepository.findById("account-2")?.balance).toBe(50000);
    });

    it("returns 400 when receiver balance would exceed MAX_SAFE_INTEGER", async () => {
      accountRepository.reset([
        { id: "sender", balance: 100 },
        { id: "receiver", balance: Number.MAX_SAFE_INTEGER - 50 },
      ]);

      const response = await request(app).post("/transfer").send({
        from_account: "sender",
        to_account: "receiver",
        amount: 100,
        idempotency_key: "k-overflow",
      });

      expect(response.status).toBe(400);
      expect(response.body).toEqual({
        error: "Receiver balance would exceed the maximum safe integer.",
      });
      expect(accountRepository.findById("sender")?.balance).toBe(100);
      expect(accountRepository.findById("receiver")?.balance).toBe(
        Number.MAX_SAFE_INTEGER - 50
      );
    });

    it("returns 500 without leaking internal details when an unexpected error occurs", async () => {
      jest.spyOn(transferService, "transfer").mockImplementationOnce(() => {
        throw new Error("Sensitive internal stack detail");
      });

      const response = await request(app).post("/transfer").send({
        from_account: "account-1",
        to_account: "account-2",
        amount: 1000,
        idempotency_key: "k-unexpected",
      });

      expect(response.status).toBe(500);
      expect(response.body).toEqual({ error: "Internal server error." });
    });
  });

  describe("idempotency", () => {
    it("returns the original TransferResult on exact retry and only debits/credits once", async () => {
      const payload = {
        from_account: "account-1",
        to_account: "account-2",
        amount: 15000,
        idempotency_key: "http-idem-1",
      };

      const first = await request(app).post("/transfer").send(payload);
      const second = await request(app).post("/transfer").send(payload);

      expect(first.status).toBe(200);
      expect(second.status).toBe(200);
      expect(second.body).toEqual(first.body);
      expect(first.body).toEqual({
        from_account: "account-1",
        to_account: "account-2",
        amount: 15000,
        sender_balance: 85000,
        receiver_balance: 65000,
      });
      expect(accountRepository.findById("account-1")?.balance).toBe(85000);
      expect(accountRepository.findById("account-2")?.balance).toBe(65000);
    });

    it("returns 409 Conflict when reusing an idempotency key with different parameters and transfers no extra money", async () => {
      const original = await request(app).post("/transfer").send({
        from_account: "account-1",
        to_account: "account-2",
        amount: 15000,
        idempotency_key: "http-idem-conflict",
      });
      expect(original.status).toBe(200);

      const conflictingPayloads = [
        {
          from_account: "account-1",
          to_account: "account-2",
          amount: 20000,
          idempotency_key: "http-idem-conflict",
        },
        {
          from_account: "account-3",
          to_account: "account-2",
          amount: 15000,
          idempotency_key: "http-idem-conflict",
        },
        {
          from_account: "account-1",
          to_account: "account-3",
          amount: 15000,
          idempotency_key: "http-idem-conflict",
        },
      ];

      for (const payload of conflictingPayloads) {
        const response = await request(app).post("/transfer").send(payload);
        expect(response.status).toBe(409);
        expect(response.body).toEqual({
          error: "Idempotency key already used with a different request",
        });
      }

      expect(accountRepository.findById("account-1")?.balance).toBe(85000);
      expect(accountRepository.findById("account-2")?.balance).toBe(65000);
      expect(accountRepository.findById("account-3")?.balance).toBe(0);
    });

    it("does not cache failed transfers and allows a corrected request with the same key to succeed", async () => {
      const failed = await request(app).post("/transfer").send({
        from_account: "account-1",
        to_account: "account-2",
        amount: 500000,
        idempotency_key: "http-idem-retry",
      });

      expect(failed.status).toBe(409);
      expect(failed.body).toEqual({ error: "Insufficient funds." });

      const retried = await request(app).post("/transfer").send({
        from_account: "account-1",
        to_account: "account-2",
        amount: 10000,
        idempotency_key: "http-idem-retry",
      });

      expect(retried.status).toBe(200);
      expect(retried.body).toEqual({
        from_account: "account-1",
        to_account: "account-2",
        amount: 10000,
        sender_balance: 90000,
        receiver_balance: 60000,
      });
      expect(accountRepository.findById("account-1")?.balance).toBe(90000);
      expect(accountRepository.findById("account-2")?.balance).toBe(60000);
    });

    it("treats identical transfers with different idempotency keys as separate transfers", async () => {
      const first = await request(app).post("/transfer").send({
        from_account: "account-1",
        to_account: "account-2",
        amount: 10000,
        idempotency_key: "http-idem-sep-1",
      });
      const second = await request(app).post("/transfer").send({
        from_account: "account-1",
        to_account: "account-2",
        amount: 10000,
        idempotency_key: "http-idem-sep-2",
      });

      expect(first.status).toBe(200);
      expect(first.body.sender_balance).toBe(90000);
      expect(first.body.receiver_balance).toBe(60000);

      expect(second.status).toBe(200);
      expect(second.body.sender_balance).toBe(80000);
      expect(second.body.receiver_balance).toBe(70000);

      expect(accountRepository.findById("account-1")?.balance).toBe(80000);
      expect(accountRepository.findById("account-2")?.balance).toBe(70000);
    });
  });

  describe("regression tests", () => {
    it("GET /accounts/:id still works", async () => {
      const response = await request(app).get("/accounts/account-1");

      expect(response.status).toBe(200);
      expect(response.body).toEqual({ id: "account-1", balance: 100000 });
    });

    it("GET /health still works", async () => {
      const response = await request(app).get("/health");

      expect(response.status).toBe(200);
      expect(response.body).toEqual({ status: "ok" });
    });
  });
});
