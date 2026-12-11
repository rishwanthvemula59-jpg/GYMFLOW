const express = require("express");
const paymentController = require("../controllers/paymentController");
const authenticateToken = require("../middleware/authenticateToken");
const authorizeRole = require("../middleware/authorizeRole");

const router = express.Router();

// Static /me route MUST appear before /:id
router.get(
  "/me",
  authenticateToken,
  authorizeRole("member"),
  paymentController.getMyPayments
);

router.post(
  "/",
  authenticateToken,
  authorizeRole("admin"),
  paymentController.createPayment
);

router.get(
  "/",
  authenticateToken,
  authorizeRole("admin"),
  paymentController.getPayments
);

router.get("/:id", authenticateToken, paymentController.getPaymentById);

router.put(
  "/:id",
  authenticateToken,
  authorizeRole("admin"),
  paymentController.confirmPayment
);

module.exports = router;
