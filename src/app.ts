import express, { NextFunction, Request, Response } from "express";
import routes from "./routes";

const app = express();

app.use(express.json());
app.use(routes);

app.use(
  (
    err: Error & { status?: number; type?: string },
    _req: Request,
    res: Response,
    _next: NextFunction
  ) => {
    if (err.type === "entity.parse.failed" || err.status === 400) {
      res.status(400).json({ error: "Invalid JSON payload." });
      return;
    }

    res.status(500).json({ error: "Internal server error." });
  }
);

export default app;
