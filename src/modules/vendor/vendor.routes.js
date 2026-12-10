import express from "express";

import authMiddleware from "../../middlewares/auth.middleware.js";
import roleMiddleware from "../../middlewares/role.middleware.js";
import vendorController from "./vendor.controller.js";

const router = express.Router();

router.get(
  "/profile",
  authMiddleware,
  roleMiddleware.vendorMiddleware,
  vendorController.getVendor,
);

router.patch(
  "/profile",
  authMiddleware,
  roleMiddleware.vendorMiddleware,
  vendorController.updateVendor,
);

router.get(
  "/store",
  authMiddleware,
  roleMiddleware.vendorMiddleware,
  vendorController.getStore,
);

router.get(
  "/store-id",
  authMiddleware,
  roleMiddleware.vendorMiddleware,
  vendorController.getStoreId,
);

router.get(
  "/categories",
  authMiddleware,
  roleMiddleware.vendorMiddleware,
  vendorController.getCategoriesWithSub,
);

router.get(
  "/:storeId",
  authMiddleware,
  roleMiddleware.vendorMiddleware,
  vendorController.getDashbordStats,
);

router.get(
  "/product/:id",
  authMiddleware,
  roleMiddleware.vendorMiddleware,
  vendorController.getProductDetail,
);

router.get(
  "/products/:storeId",
  authMiddleware,
  roleMiddleware.vendorMiddleware,
  vendorController.getProductsByStoreId,
);

router.get(
  "/orders/:storeId",
  authMiddleware,
  roleMiddleware.vendorMiddleware,
  vendorController.getOrders,
);

router.get(
  "/order/:orderId",
  authMiddleware,
  roleMiddleware.vendorMiddleware,
  vendorController.getOrderItems,
);

export default router;
