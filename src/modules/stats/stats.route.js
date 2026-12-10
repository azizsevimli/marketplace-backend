import express from "express";

import authMiddleware from "../../middlewares/auth.middleware.js";
import roleMiddleware from "../../middlewares/role.middleware.js";
import statsController from "./stats.controller.js";

const router = express.Router();

router.get(
  "/stores/:storeId/sales",
  authMiddleware,
  roleMiddleware.vendorMiddleware,
  statsController.getStoreSalesStats,
);

export default router;
