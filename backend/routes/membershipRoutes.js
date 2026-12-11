const express = require("express");
const membershipController = require("../controllers/membershipController");
const authenticateToken = require("../middleware/authenticateToken");
const authorizeRole = require("../middleware/authorizeRole");

const router = express.Router();

// Static member route declared before dynamic routes
router.get(
  "/me",
  authenticateToken,
  authorizeRole("member"),
  membershipController.getMyMemberships
);

router.get(
  "/member/:id",
  authenticateToken,
  authorizeRole("admin"),
  membershipController.getMemberMemberships
);

router.get(
  "/",
  authenticateToken,
  authorizeRole("admin"),
  membershipController.getAllMemberships
);

router.post(
  "/",
  authenticateToken,
  authorizeRole("admin"),
  membershipController.assignMembership
);

router.post(
  "/:id/renew",
  authenticateToken,
  authorizeRole("admin"),
  membershipController.renewMembership
);

router.put(
  "/:id/payment",
  authenticateToken,
  authorizeRole("admin"),
  membershipController.updateMembershipPayment
);

module.exports = router;
