const User = require("../models/User");
const Membership = require("../models/Membership");
const Attendance = require("../models/Attendance");
const Payment = require("../models/Payment");
const {
  getKolkataDateString,
  evaluateMembership,
  MS_PER_DAY,
} = require("../utils/calculateExpiry");
const { addDaysToDateString, calculateStreakStats } = require("../utils/calculateStreak");

/**
 * Build the 7-day attendance summary ending today in Asia/Kolkata.
 */
async function buildWeeklyAttendance(todayStr) {
  const days = [];
  for (let offset = -6; offset <= 0; offset += 1) {
    const dateStr = addDaysToDateString(todayStr, offset);
    days.push(dateStr);
  }

  const records = await Attendance.find({
    attendanceDate: { $in: days },
  }).select("attendanceDate");

  const countsMap = {};
  for (const d of days) {
    countsMap[d] = 0;
  }
  for (const rec of records) {
    if (countsMap[rec.attendanceDate] !== undefined) {
      countsMap[rec.attendanceDate] += 1;
    }
  }

  return days.map((dateStr) => {
    const labelDate = new Date(`${dateStr}T12:00:00+05:30`);
    const shortLabel = new Intl.DateTimeFormat("en-IN", {
      timeZone: "Asia/Kolkata",
      weekday: "short",
      day: "numeric",
    }).format(labelDate);
    return {
      date: dateStr,
      label: shortLabel,
      count: countsMap[dateStr],
    };
  });
}

/**
 * GET /api/dashboard (Admin)
 * Compute all gym statistics and dashboard widgets from real database records.
 */
async function getAdminDashboard(req, res) {
  try {
    const now = new Date();
    const todayStr = getKolkataDateString(now);
    const sevenDaysLater = new Date(now.getTime() + 7 * MS_PER_DAY);

    const members = await User.find({ role: "member" }).select("isActive");
    const memberships = await Membership.find().populate("memberId", "name mobile isActive");
    const todayAttendanceList = await Attendance.find({ attendanceDate: todayStr }).select("_id");
    const payments = await Payment.find().select("amount paidAmount status");
    const weeklyAttendance = await buildWeeklyAttendance(todayStr);

    const recentMembers = await User.find({ role: "member" })
      .select("-password")
      .sort({ createdAt: -1 })
      .limit(5);

    const recentAttendance = await Attendance.find()
      .populate("memberId", "name mobile")
      .sort({ checkInTime: -1 })
      .limit(5);

    const recentPayments = await Payment.find()
      .populate("memberId", "name")
      .populate("membershipId", "planName")
      .sort({ createdAt: -1 })
      .limit(5);

    const totalMembers = members.length;
    const activeMembers = members.filter((m) => m.isActive).length;

    let activeMemberships = 0;
    let expiredMemberships = 0;
    let pendingMemberships = 0;
    let notStartedMemberships = 0;
    const expiringMemberships = [];

    for (const ms of memberships) {
      const memberActive = ms.memberId ? ms.memberId.isActive : false;
      const evalResult = evaluateMembership(ms, memberActive, now);

      if (evalResult.status === "Active") {
        activeMemberships += 1;
        if (new Date(ms.expiryDate) <= sevenDaysLater) {
          expiringMemberships.push({
            _id: ms._id,
            memberName: ms.memberId?.name || "Unknown",
            memberMobile: ms.memberId?.mobile || "-",
            planName: ms.planName,
            expiryDate: ms.expiryDate,
            remainingDays: evalResult.remainingDays,
          });
        }
      } else if (evalResult.status === "Expired") {
        expiredMemberships += 1;
      } else if (
        evalResult.status === "Pending payment" ||
        evalResult.status === "Partial payment"
      ) {
        pendingMemberships += 1;
      } else if (evalResult.status === "Not started") {
        notStartedMemberships += 1;
      }
    }

    expiringMemberships.sort((a, b) => new Date(a.expiryDate) - new Date(b.expiryDate));

    let totalCollectedPayments = 0;
    let pendingPaymentAmount = 0;
    for (const p of payments) {
      const paid =
        typeof p.paidAmount === "number"
          ? Math.max(0, Math.min(p.amount, p.paidAmount))
          : p.status === "Paid"
          ? p.amount
          : 0;
      totalCollectedPayments += paid;
      pendingPaymentAmount += Math.max(0, p.amount - paid);
    }

    return res.status(200).json({
      success: true,
      data: {
        stats: {
          totalMembers,
          activeMembers,
          activeMemberships,
          expiredMemberships,
          pendingMemberships,
          notStartedMemberships,
          todayAttendance: todayAttendanceList.length,
          totalCollectedPayments,
          pendingPaymentAmount,
        },
        weeklyAttendance,
        membershipDistribution: [
          { label: "Active", count: activeMemberships },
          { label: "Pending payment", count: pendingMemberships },
          { label: "Expired", count: expiredMemberships },
          { label: "Not started", count: notStartedMemberships },
        ],
        recentMembers,
        recentAttendance,
        recentPayments,
        expiringMemberships: expiringMemberships.slice(0, 6),
      },
    });
  } catch (error) {
    console.error("Admin dashboard error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Unable to load admin dashboard statistics.",
    });
  }
}

/**
 * GET /api/dashboard/me (Member)
 * Returns personalized membership validity, streak, monthly visits, and recent payments.
 */
async function getMemberDashboard(req, res) {
  try {
    const now = new Date();
    const memberships = await Membership.find({ memberId: req.user._id }).sort({
      startDate: -1,
      createdAt: -1,
    });
    const attendanceRecords = await Attendance.find({ memberId: req.user._id }).select(
      "attendanceDate checkInTime"
    );
    const recentPayments = await Payment.find({ memberId: req.user._id })
      .populate("membershipId", "planName")
      .sort({ createdAt: -1 })
      .limit(5);

    const evaluatedMemberships = memberships.map((ms) => ({
      ...ms.toObject(),
      ...evaluateMembership(ms, req.user.isActive, now),
    }));

    // Pick the most relevant membership to highlight on the dashboard
    const currentMembership =
      evaluatedMemberships.find((m) => m.status === "Active") ||
      evaluatedMemberships.find((m) => m.status === "Not started") ||
      evaluatedMemberships.find((m) => m.status === "Partial payment") ||
      evaluatedMemberships.find((m) => m.status === "Pending payment") ||
      evaluatedMemberships[0] ||
      null;

    const streakStats = calculateStreakStats(
      attendanceRecords.map((a) => a.attendanceDate),
      now
    );

    return res.status(200).json({
      success: true,
      data: {
        member: {
          _id: req.user._id,
          name: req.user.name,
          email: req.user.email,
          mobile: req.user.mobile,
          isActive: req.user.isActive,
        },
        currentMembership,
        attendanceStats: streakStats,
        recentPayments,
      },
    });
  } catch (error) {
    console.error("Member dashboard error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Unable to load member dashboard.",
    });
  }
}

/**
 * GET /api/dashboard/attendance (Admin)
 * Returns weekly attendance chart data.
 */
async function getDashboardAttendance(req, res) {
  try {
    const todayStr = getKolkataDateString(new Date());
    const weeklyAttendance = await buildWeeklyAttendance(todayStr);

    return res.status(200).json({
      success: true,
      data: weeklyAttendance,
    });
  } catch (error) {
    console.error("Dashboard attendance error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Unable to load attendance summary.",
    });
  }
}

module.exports = {
  getAdminDashboard,
  getMemberDashboard,
  getDashboardAttendance,
};
