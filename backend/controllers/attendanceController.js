const Attendance = require("../models/Attendance");
const Membership = require("../models/Membership");
const User = require("../models/User");
const { getKolkataDateString, evaluateMembership } = require("../utils/calculateExpiry");
const { calculateStreakStats } = require("../utils/calculateStreak");
const { escapeRegex, isValidObjectId, parsePagination } = require("../utils/validators");

/**
 * POST /api/attendance/check-in (Member)
 * Validates active account, active paid membership, and prevents duplicate daily check-in.
 */
async function checkIn(req, res) {
  try {
    const member = req.user;
    if (!member.isActive) {
      return res.status(403).json({
        success: false,
        message: "Your account is inactive. Please contact the gym administrator.",
      });
    }

    const now = new Date();
    const memberships = await Membership.find({ memberId: member._id }).sort({
      startDate: -1,
      createdAt: -1,
    });

    if (memberships.length === 0) {
      return res.status(403).json({
        success: false,
        message: "No membership found. Please contact the gym administrator to assign a plan.",
      });
    }

    const evaluated = memberships.map((ms) => ({
      membership: ms,
      ...evaluateMembership(ms, member.isActive, now),
    }));

    const activeMembership = evaluated.find((item) => item.isValid);

    if (!activeMembership) {
      const hasPending = evaluated.some((item) => item.status === "Pending payment");
      const hasPartial = evaluated.some((item) => item.status === "Partial payment");
      const hasNotStarted = evaluated.some((item) => item.status === "Not started");

      if (hasPartial) {
        return res.status(403).json({
          success: false,
          message: "Your membership payment is incomplete. Please clear the pending balance.",
        });
      }
      if (hasPending) {
        return res.status(403).json({
          success: false,
          message: "Your membership payment is pending.",
        });
      }
      if (hasNotStarted) {
        return res.status(403).json({
          success: false,
          message: "Your membership has not started yet.",
        });
      }
      return res.status(403).json({
        success: false,
        message: "Your membership has expired. Please renew your membership.",
      });
    }

    const todayStr = getKolkataDateString(now);

    const existingToday = await Attendance.findOne({
      memberId: member._id,
      attendanceDate: todayStr,
    });

    if (existingToday) {
      return res.status(409).json({
        success: false,
        message: "Attendance already marked today.",
        data: existingToday,
      });
    }

    const record = await Attendance.create({
      memberId: member._id,
      attendanceDate: todayStr,
      checkInTime: now,
    });

    return res.status(201).json({
      success: true,
      message: "Attendance marked successfully.",
      data: record,
    });
  } catch (error) {
    if (error && error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Attendance already marked today.",
      });
    }
    console.error("Check-in error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Unable to mark attendance.",
    });
  }
}

/**
 * GET /api/attendance/me (Member)
 * Returns the authenticated member's attendance history and streak statistics.
 */
async function getMyAttendance(req, res) {
  try {
    const records = await Attendance.find({ memberId: req.user._id }).sort({
      attendanceDate: -1,
      checkInTime: -1,
    });

    const dates = records.map((r) => r.attendanceDate);
    const stats = calculateStreakStats(dates);

    return res.status(200).json({
      success: true,
      data: {
        records,
        stats,
      },
    });
  } catch (error) {
    console.error("Get my attendance error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Unable to fetch attendance history.",
    });
  }
}

/**
 * GET /api/attendance/streak (Member)
 * Returns current streak, longest streak, total visits, and visits this month.
 */
async function getMyStreak(req, res) {
  try {
    const records = await Attendance.find({ memberId: req.user._id }).select("attendanceDate");
    const dates = records.map((r) => r.attendanceDate);
    const stats = calculateStreakStats(dates);

    return res.status(200).json({
      success: true,
      data: stats,
    });
  } catch (error) {
    console.error("Get streak error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Unable to calculate attendance streak.",
    });
  }
}

/**
 * GET /api/attendance (Admin)
 * View attendance records with optional date filter, member search, and pagination.
 */
async function getAllAttendance(req, res) {
  try {
    const { date = "", search = "", memberId = "", sortBy = "checkInTime", order = "desc" } =
      req.query;
    const { page, limit, offset } = parsePagination(req.query);

    const filter = {};

    if (date.trim()) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date.trim())) {
        return res.status(400).json({
          success: false,
          message: "Invalid date format. Use YYYY-MM-DD.",
        });
      }
      filter.attendanceDate = date.trim();
    }

    if (memberId.trim()) {
      if (!isValidObjectId(memberId.trim())) {
        return res.status(400).json({
          success: false,
          message: "Invalid memberId parameter.",
        });
      }
      filter.memberId = memberId.trim();
    } else if (search.trim()) {
      const safeRegex = new RegExp(escapeRegex(search.trim()), "i");
      const matchingUsers = await User.find({
        role: "member",
        $or: [{ name: safeRegex }, { mobile: safeRegex }, { email: safeRegex }],
      }).select("_id");
      filter.memberId = { $in: matchingUsers.map((u) => u._id) };
    }

    const allowedSortFields = ["attendanceDate", "checkInTime"];
    const sortField = allowedSortFields.includes(sortBy) ? sortBy : "checkInTime";
    const sortDirection = order === "asc" ? 1 : -1;

    const records = await Attendance.find(filter)
      .populate("memberId", "name email mobile isActive")
      .sort({ [sortField]: sortDirection })
      .skip(offset)
      .limit(limit);

    const total = await Attendance.countDocuments(filter);

    return res.status(200).json({
      success: true,
      data: records,
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    });
  } catch (error) {
    console.error("Get all attendance error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Unable to fetch attendance records.",
    });
  }
}

/**
 * GET /api/attendance/today (Admin)
 * Returns today's attendance count and check-in list in Asia/Kolkata timezone.
 */
async function getTodayAttendance(req, res) {
  try {
    const todayStr = getKolkataDateString(new Date());
    const records = await Attendance.find({ attendanceDate: todayStr })
      .populate("memberId", "name email mobile")
      .sort({ checkInTime: -1 });

    return res.status(200).json({
      success: true,
      data: {
        date: todayStr,
        count: records.length,
        records,
      },
    });
  } catch (error) {
    console.error("Get today attendance error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Unable to fetch today's attendance.",
    });
  }
}

module.exports = {
  checkIn,
  getMyAttendance,
  getMyStreak,
  getAllAttendance,
  getTodayAttendance,
};
