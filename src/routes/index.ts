import { Request, Response, Router } from "express";
import accountRoutes from "./account.routes";

const router = Router();

router.get("/health", (_req: Request, res: Response) => {
  res.status(200).json({ status: "ok" });
});

router.use("/accounts", accountRoutes);

export default router;
