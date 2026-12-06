import request from "supertest";
import app from "../src/app";
import { accountRepository } from "../src/repositories/account.repository";

describe("Account routes", () => {
  beforeEach(() => {
    accountRepository.reset();
  });

  it("GET /accounts/account-1 returns HTTP 200 with account-1 details", async () => {
    const response = await request(app).get("/accounts/account-1");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      id: "account-1",
      balance: 100000,
    });
  });

  it("GET /accounts/account-2 returns HTTP 200 with account-2 details", async () => {
    const response = await request(app).get("/accounts/account-2");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      id: "account-2",
      balance: 50000,
    });
  });

  it("GET /accounts/unknown returns HTTP 404 with Account not found error", async () => {
    const response = await request(app).get("/accounts/unknown");

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      error: "Account not found",
    });
  });

  it("GET /health still returns HTTP 200 and { status: 'ok' }", async () => {
    const response = await request(app).get("/health");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: "ok" });
  });
});
