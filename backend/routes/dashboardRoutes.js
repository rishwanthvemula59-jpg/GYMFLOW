const express = require("express");
const dashboardController = require("../controllers/dashboardController");
const authenticateToken = require("../middleware/authenticateToken");
const authorizeRole = require("../middleware/authorizeRole");

const router = express.Router();

router.get(
  "/me",
  authenticateToken,
  authorizeRole("member"),
  dashboardController.getMemberDashboard
);

router.get(
  "/attendance",
  authenticateToken,
  authorizeRole("admin"),
  dashboardController.getDashboardAttendance
);

router.get(
  "/",
  authenticateToken,
  authorizeRole("admin"),
  dashboardController.getAdminDashboard
);

module.exports = router;
