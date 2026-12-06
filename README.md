# Wallet Transfer API

A REST API for wallet-to-wallet transfers built with Node.js, TypeScript, and Express.

Currently, the project includes the Express application scaffold, TypeScript configuration, Jest/Supertest setup, a health-check endpoint (`GET /health`), an in-memory account model and repository with atomic synchronous transfers (`AccountRepository.transferBalance`), an account lookup endpoint (`GET /accounts/:id`), and the `POST /transfer` endpoint backed by `TransferService`. Idempotency caching has not been implemented yet.

## Technology Stack

- **Runtime:** Node.js
- **Language:** TypeScript (`^6.0.3`)
- **Framework:** Express (`^5.3.0`)
- **Development Runner:** `tsx` (`^4.23.15`)
- **Testing:** Jest (`^30.5.2`), `ts-jest` (`^29.4.15`), Supertest (`^7.3.2`)

## Prerequisites

- **Node.js:** `>= 22.18.0` (verified on `v24.18.0`; native TypeScript stripping in Node.js is used to load `jest.config.ts`)
- **npm:** Included with Node.js (verified on `12.2.3`)

## Installation

```bash
npm install
```

## Running the Application

### Development Mode

Start the server with automatic reload on file changes (`tsx watch src/server.ts`):

```bash
npm run dev
```

The server listens on the `PORT` environment variable, defaulting to `3000`.

### Production Build

Compile TypeScript files from `src/` into `dist/` (`tsc`):

```bash
npm run build
```

### Production Startup

Run the compiled JavaScript application (`node dist/server.js`):

```bash
npm start
```

## Testing

Run the automated test suite (`jest`):

```bash
npm test
```

Run tests in watch mode (`jest --watch`):

```bash
npm run test:watch
```

## Type Checking

Run TypeScript type checking without emitting build artifacts (`tsc --noEmit`):

```bash
npm run typecheck
```

## Project Structure

```text
src/
  app.ts                        # Express application setup and middleware
  server.ts                     # HTTP server entry point (uses PORT env var, defaults to 3000)
  controllers/
    account.controller.ts       # HTTP handlers for account endpoints
    transfer.controller.ts      # HTTP handler for POST /transfer
  repositories/
    account.repository.ts       # In-memory Map-based AccountRepository
  routes/
    account.routes.ts           # Account route definitions (/accounts)
    index.ts                    # Root router (/health, /accounts, /transfer)
    transfer.routes.ts          # Transfer route definitions (/transfer)
  services/
    transfer.service.ts         # Transfer business rules and balance update orchestration
  types/
    account.ts                  # Account interface definition
    transfer.ts                 # TransferRequest and TransferResult interfaces
tests/
  account.repository.test.ts    # AccountRepository unit tests
  account.routes.test.ts        # Account endpoint integration tests
  app.test.ts                   # Health-check integration tests
  transfer.routes.test.ts       # POST /transfer integration tests
  transfer.service.test.ts      # TransferService unit tests
.gitignore
jest.config.ts                  # Jest and ts-jest configuration
package.json
package-lock.json
README.md
tsconfig.json                   # Strict TypeScript configuration (src/ -> dist/)
```

## Account Model & In-Memory Storage

### `Account` Interface (`src/types/account.ts`)

```ts
export interface Account {
  id: string;
  balance: number;
}
```

- `id`: Unique non-empty string identifier for the account.
- `balance`: Integer currency units (for example, cents), validated as a non-negative safe integer rather than floating-point decimals.

### `AccountRepository` (`src/repositories/account.repository.ts`)

Accounts are stored in memory using a private `Map<string, Account>`. All operations copy account objects on write and read so external modifications to returned or input objects cannot alter stored data.

> **Note:** Because storage is strictly in-memory, all account data is temporary and resets whenever the application restarts.

#### Initial Development Accounts

By default, `AccountRepository` initializes with three accounts:

| Account ID | Balance (units) |
| --- | ---: |
| `account-1` | `100000` |
| `account-2` | `50000` |
| `account-3` | `0` |

#### Available Operations

- `findById(id: string): Account | undefined` — Returns a copy of the matching account, or `undefined` if not found.
- `findAll(): Account[]` — Returns an array of independent copies of all stored accounts.
- `create(account: Account): Account` — Validates a non-empty unique `id` and non-negative safe-integer `balance`, stores a copy, and returns a copy.
- `updateBalance(id: string, balance: number): Account | undefined` — Validates a non-negative safe-integer `balance`, updates the account if it exists and returns a copy, or returns `undefined` if the account does not exist.
- `transferBalance(fromAccountId: string, toAccountId: string, amount: number): TransferResult` — Atomically validates and executes an in-memory transfer between two accounts in one synchronous operation.
- `reset(initialAccounts?: readonly Account[]): void` — Resets stored accounts back to the initial development accounts.

#### Atomic In-Memory Transfer (`transferBalance`)

`AccountRepository.transferBalance` prevents partial transfers in the in-memory store by performing every check and calculation before mutating either account:

1. Validates `amount` is a positive safe integer and `fromAccountId !== toAccountId`.
2. Retrieves both accounts from the internal `Map` and verifies both exist.
3. Checks sufficient funds (`sender.balance >= amount`) and calculates both resulting balances, verifying both remain non-negative safe integers (preventing overdrafts and overflow).
4. Only after every validation succeeds, writes both updated `Account` entries synchronously into the `Map` in one operation without `await` points or intermediate exposed state.

> **Scope & Limitations:** Because storage is an in-memory JavaScript `Map`, `transferBalance` provides **synchronous, process-local** atomicity only. It is **not** a database transaction or distributed transaction and does not persist across restarts or coordinate across multiple processes.

## Transfer Business Logic

### Transfer Types (`src/types/transfer.ts`)

```ts
export interface TransferRequest {
  from_account: string;
  to_account: string;
  amount: number;
  idempotency_key: string;
}

export interface TransferResult {
  from_account: string;
  to_account: string;
  amount: number;
  sender_balance: number;
  receiver_balance: number;
}
```

### `TransferService` (`src/services/transfer.service.ts`)

`TransferService` accepts an `AccountRepository` instance via constructor injection and exposes `transfer(request: TransferRequest): TransferResult`, delegating the atomic validation and balance update to `accountRepository.transferBalance(...)`.

#### Validation Rules

All validations and balance calculations are performed before modifying either account; invalid requests throw a `TransferError` with a descriptive `code` and `message`:

- **Amount validation:** `amount` must be a positive safe integer (`> 0` and `Number.isSafeInteger(amount)`).
- **Account validation:** `from_account` and `to_account` must be distinct accounts, and both must exist in the repository.
- **Balance validation:** Sender must have `balance >= amount` (no overdrafts), and the receiver's resulting balance must not exceed `Number.MAX_SAFE_INTEGER`.

#### Current Behavior & Limitations

- Balance updates are performed atomically in memory via `AccountRepository.transferBalance` (synchronous and process-local; not a database or distributed transaction).
- `idempotency_key` is required in `POST /transfer` requests and present on `TransferRequest`, but idempotency caching/deduplication is **not implemented yet**.

## Available Endpoints

> **Note:** `POST /transfer` uses atomic synchronous in-memory balance updates, but idempotency caching is not implemented yet.

### `GET /health`

Health-check endpoint to verify the service is running.

**Response (`200 OK`):**

```json
{
  "status": "ok"
}
```

### `GET /accounts/:id`

Retrieve a single account by its ID.

#### URL Parameters

- `id` *(required)* — Unique identifier of the account to retrieve.

#### Responses

- **Account Found (`200 OK`):**

```json
{
  "id": "account-1",
  "balance": 100000
}
```

- **Account Not Found (`404 Not Found`):**

```json
{
  "error": "Account not found"
}
```

### `POST /transfer`

Execute a wallet-to-wallet transfer between two accounts.

> **Note:** Idempotency caching is not implemented yet. Duplicate requests with the same `idempotency_key` will currently be processed again rather than returning a cached result.

#### Request Body (`application/json`)

All fields are required:

- `from_account` *(non-empty string)* — Sender account ID.
- `to_account` *(non-empty string)* — Receiver account ID (must differ from `from_account`).
- `amount` *(positive safe integer)* — Amount to transfer in integer currency units.
- `idempotency_key` *(non-empty string)* — Client-supplied key reserved for idempotency in a later goal.

**Request Example:**

```json
{
  "from_account": "account-1",
  "to_account": "account-2",
  "amount": 25000,
  "idempotency_key": "tx-001"
}
```

#### Responses

- **Transfer Succeeded (`200 OK`):**

```json
{
  "from_account": "account-1",
  "to_account": "account-2",
  "amount": 25000,
  "sender_balance": 75000,
  "receiver_balance": 75000
}
```

- **Error Response (`400`, `404`, `409`, or `500`):**

```json
{
  "error": "Insufficient funds."
}
```

#### HTTP Status Codes

| Status Code | Meaning |
| --- | --- |
| `200 OK` | Transfer succeeded |
| `400 Bad Request` | Invalid JSON/request body, missing/invalid fields, invalid amount, same sender and receiver, or receiver balance overflow |
| `404 Not Found` | Sender or receiver account not found |
| `409 Conflict` | Insufficient funds in sender account |
| `500 Internal Server Error` | Unexpected server error |

#### Example `curl` Command

```bash
curl -X POST http://localhost:3000/transfer \
  -H "Content-Type: application/json" \
  -d '{"from_account":"account-1","to_account":"account-2","amount":25000,"idempotency_key":"tx-001"}'
```
