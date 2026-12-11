const express = require("express");
const attendanceController = require("../controllers/attendanceController");
const authenticateToken = require("../middleware/authenticateToken");
const authorizeRole = require("../middleware/authorizeRole");

const router = express.Router();

// Member routes
router.post(
  "/check-in",
  authenticateToken,
  authorizeRole("member"),
  attendanceController.checkIn
);
router.get(
  "/me",
  authenticateToken,
  authorizeRole("member"),
  attendanceController.getMyAttendance
);
router.get(
  "/streak",
  authenticateToken,
  authorizeRole("member"),
  attendanceController.getMyStreak
);

// Admin routes
router.get(
  "/today",
  authenticateToken,
  authorizeRole("admin"),
  attendanceController.getTodayAttendance
);
router.get(
  "/",
  authenticateToken,
  authorizeRole("admin"),
  attendanceController.getAllAttendance
);

module.exports = router;
