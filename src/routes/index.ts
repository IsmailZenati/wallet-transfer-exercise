import { Request, Response, Router } from "express";
import accountRoutes from "./account.routes";
import transferRoutes from "./transfer.routes";

const router = Router();

router.get("/health", (_req: Request, res: Response) => {
  res.status(200).json({ status: "ok" });
});

router.use("/accounts", accountRoutes);
router.use("/transfer", transferRoutes);

export default router;
