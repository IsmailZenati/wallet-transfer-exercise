# Wallet Transfer API

A REST API for wallet-to-wallet transfers built with Node.js, TypeScript, and Express.

Currently, the project is at the initial setup stage with the Express application scaffold, TypeScript configuration, test runner setup, and a health-check endpoint.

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
  app.ts            # Express application setup and middleware
  server.ts         # HTTP server entry point (uses PORT env var, defaults to 3000)
  routes/
    index.ts        # Route definitions
tests/
  app.test.ts       # Supertest integration tests
.gitignore
jest.config.ts      # Jest and ts-jest configuration
package.json
package-lock.json
README.md
tsconfig.json       # Strict TypeScript configuration (src/ -> dist/)
```

## Available Endpoints

### `GET /health`

Health-check endpoint to verify the service is running.

**Response (`200 OK`):**

```json
{
  "status": "ok"
}
```
