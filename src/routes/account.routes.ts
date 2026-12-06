import { Router } from "express";
import { getAccountById } from "../controllers/account.controller";

const router = Router();

router.get("/:id", getAccountById);

export default router;
