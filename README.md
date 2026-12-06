# Wallet Transfer API

A REST API for wallet-to-wallet transfers built with Node.js, TypeScript, and Express.

Currently, the project includes the Express application scaffold, TypeScript configuration, Jest/Supertest setup, a health-check endpoint (`GET /health`), an in-memory account model and repository, and an account lookup endpoint (`GET /accounts/:id`). Transfer functionality has not been implemented yet.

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
  repositories/
    account.repository.ts       # In-memory Map-based AccountRepository
  routes/
    account.routes.ts           # Account route definitions (/accounts)
    index.ts                    # Root router (/health and /accounts)
  types/
    account.ts                  # Account interface definition
tests/
  account.repository.test.ts    # AccountRepository unit tests
  account.routes.test.ts        # Account endpoint integration tests
  app.test.ts                   # Health-check integration tests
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
- `reset(initialAccounts?: readonly Account[]): void` — Resets stored accounts back to the initial development accounts.

## Available Endpoints

> **Note:** Money transfer functionality (`POST /transfer`, transaction logic, and idempotency) has not been implemented yet.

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
