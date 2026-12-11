const User = require("../models/User");
const Membership = require("../models/Membership");
const Payment = require("../models/Payment");
const { getSqliteDb } = require("../config/sqlite");
const {
  parseKolkataStartOfDay,
  calculateExpiry,
  evaluateMembership,
} = require("../utils/calculateExpiry");
const { isValidObjectId, escapeRegex, parsePagination } = require("../utils/validators");

const ALLOWED_METHODS = ["Cash", "UPI", "Card"];

function derivePaymentAmounts(membershipPlain, paymentDoc) {
  const totalFee = Number(membershipPlain.price || 0);
  let paidAmount = 0;

  if (typeof membershipPlain.paidAmount === "number") {
    paidAmount = membershipPlain.paidAmount;
  } else if (paymentDoc && typeof paymentDoc.paidAmount === "number") {
    paidAmount = paymentDoc.paidAmount;
  } else if (membershipPlain.paymentStatus === "Paid") {
    paidAmount = totalFee;
  }

  paidAmount = Math.max(0, Math.min(totalFee, paidAmount));
  const pendingAmount = Math.max(0, totalFee - paidAmount);
  return { paidAmount, pendingAmount };
}

function formatMembershipWithStatus(membershipDoc, memberIsActive = true, paymentDoc = null) {
  const plain = membershipDoc.toObject ? membershipDoc.toObject() : membershipDoc;
  const evaluation = evaluateMembership(plain, memberIsActive);
  const { paidAmount, pendingAmount } = derivePaymentAmounts(plain, paymentDoc);

  return {
    ...plain,
    paidAmount,
    pendingAmount,
    paymentId: paymentDoc ? paymentDoc._id : null,
    paymentMethod: paymentDoc ? paymentDoc.paymentMethod : null,
    paymentDate: paymentDoc ? paymentDoc.paymentDate : null,
    referenceNumber: paymentDoc ? paymentDoc.referenceNumber : "",
    status: evaluation.status,
    isValid: evaluation.isValid,
    remainingDays: evaluation.remainingDays,
  };
}

/**
 * Resolve and validate paidAmount + paymentMethod for membership creation/editing.
 */
function resolvePaymentInput(totalPrice, rawPaidAmount, paymentMethod) {
  const paidAmount =
    rawPaidAmount === undefined || rawPaidAmount === null || rawPaidAmount === ""
      ? 0
      : Number(rawPaidAmount);

  if (!Number.isFinite(paidAmount) || paidAmount < 0) {
    return { error: "Paid amount cannot be negative." };
  }
  if (paidAmount > totalPrice) {
    return { error: `Paid amount cannot exceed plan fee (${totalPrice}).` };
  }

  const roundedPaid = Math.round(paidAmount);
  let status = "Pending";
  if (roundedPaid >= totalPrice) {
    status = "Paid";
  } else if (roundedPaid > 0) {
    status = "Partial";
  }

  let cleanMethod = null;
  if (roundedPaid > 0) {
    if (!ALLOWED_METHODS.includes(paymentMethod)) {
      return { error: "Select a valid payment method (Cash, UPI, or Card) when recording a payment." };
    }
    cleanMethod = paymentMethod;
  } else if (paymentMethod && ALLOWED_METHODS.includes(paymentMethod)) {
    cleanMethod = paymentMethod;
  }

  return { paidAmount: roundedPaid, status, paymentMethod: cleanMethod };
}

async function attachPaymentsToMemberships(membershipDocs, resolveIsActive) {
  const ids = membershipDocs.map((m) => m._id);
  const payments = await Payment.find({ membershipId: { $in: ids } });
  const paymentMap = new Map();
  for (const p of payments) {
    paymentMap.set(p.membershipId.toString(), p);
  }

  return membershipDocs.map((ms) => {
    const paymentDoc = paymentMap.get(ms._id.toString()) || null;
    const isActive = resolveIsActive(ms);
    return formatMembershipWithStatus(ms, isActive, paymentDoc);
  });
}

/**
 * Check if a member already has a confirmed (Paid) membership overlapping [startDate, expiryDate).
 */
async function hasOverlappingConfirmedMembership(
  memberId,
  startDate,
  expiryDate,
  excludeMembershipId = null
) {
  const query = {
    memberId,
    paymentStatus: "Paid",
    startDate: { $lt: expiryDate },
    expiryDate: { $gt: startDate },
  };
  if (excludeMembershipId) {
    query._id = { $ne: excludeMembershipId };
  }
  const overlapping = await Membership.findOne(query);
  return Boolean(overlapping);
}

/**
 * POST /api/memberships (Admin)
 * Assign a SQLite membership plan to an active member and create a payment record
 * (supporting Pending, Partial/Half, or Full Paid on assignment).
 */
async function assignMembership(req, res) {
  try {
    const {
      memberId,
      planId,
      startDate,
      paidAmount: rawPaidAmount = 0,
      paymentMethod = null,
      referenceNumber = "",
    } = req.body;

    if (!isValidObjectId(memberId)) {
      return res.status(400).json({
        success: false,
        message: "Valid member ID is required.",
      });
    }

    const numericPlanId = Number(planId);
    if (!Number.isInteger(numericPlanId) || numericPlanId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Valid numeric plan ID is required.",
      });
    }

    const member = await User.findOne({ _id: memberId, role: "member" });
    if (!member) {
      return res.status(404).json({
        success: false,
        message: "Member not found.",
      });
    }

    if (!member.isActive) {
      return res.status(400).json({
        success: false,
        message: "Cannot assign a membership to an inactive member.",
      });
    }

    const db = await getSqliteDb();
    const plan = await db.get("SELECT * FROM plans WHERE plan_id = ?", [numericPlanId]);

    if (!plan) {
      return res.status(404).json({
        success: false,
        message: "Membership plan not found.",
      });
    }

    if (plan.is_active !== 1) {
      return res.status(400).json({
        success: false,
        message: "Cannot assign an inactive membership plan.",
      });
    }

    const paymentEval = resolvePaymentInput(plan.price, rawPaidAmount, paymentMethod);
    if (paymentEval.error) {
      return res.status(400).json({ success: false, message: paymentEval.error });
    }

    let parsedStartDate;
    try {
      parsedStartDate = parseKolkataStartOfDay(startDate || new Date());
    } catch (err) {
      return res.status(400).json({
        success: false,
        message: "Invalid start date format. Use YYYY-MM-DD.",
      });
    }

    const expiryDate = calculateExpiry(parsedStartDate, plan.duration_days);

    const hasOverlap = await hasOverlappingConfirmedMembership(
      member._id,
      parsedStartDate,
      expiryDate
    );
    if (hasOverlap) {
      return res.status(409).json({
        success: false,
        message:
          "Member already has an active or confirmed membership overlapping this date range. Use Renew instead.",
      });
    }

    const membership = await Membership.create({
      memberId: member._id,
      planId: plan.plan_id,
      planName: plan.plan_name,
      durationDays: plan.duration_days,
      price: plan.price,
      paidAmount: paymentEval.paidAmount,
      startDate: parsedStartDate,
      expiryDate,
      paymentStatus: paymentEval.status,
    });

    const payment = await Payment.create({
      memberId: member._id,
      membershipId: membership._id,
      amount: plan.price,
      paidAmount: paymentEval.paidAmount,
      paymentMethod: paymentEval.paymentMethod,
      status: paymentEval.status,
      paymentDate: paymentEval.paidAmount > 0 ? new Date() : null,
      referenceNumber: String(referenceNumber || "").trim(),
    });

    return res.status(201).json({
      success: true,
      message:
        paymentEval.status === "Paid"
          ? "Membership assigned and marked as Paid."
          : paymentEval.status === "Partial"
          ? "Membership assigned with partial payment recorded."
          : "Membership assigned with pending payment.",
      data: {
        membership: formatMembershipWithStatus(membership, member.isActive, payment),
        paymentId: payment._id,
      },
    });
  } catch (error) {
    console.error("Assign membership error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Unable to assign membership.",
    });
  }
}

/**
 * GET /api/memberships (Admin)
 * List all memberships with embedded payment totals, search, filters, and pagination.
 */
async function getAllMemberships(req, res) {
  try {
    const { search = "", paymentStatus = "", status = "" } = req.query;
    const { page, limit, offset } = parsePagination(req.query);

    const filter = {};
    if (["Pending", "Partial", "Paid"].includes(paymentStatus)) {
      filter.paymentStatus = paymentStatus;
    }

    if (search.trim()) {
      const safeRegex = new RegExp(escapeRegex(search.trim()), "i");
      const matchingUsers = await User.find({
        role: "member",
        $or: [{ name: safeRegex }, { mobile: safeRegex }, { email: safeRegex }],
      }).select("_id");
      const userIds = matchingUsers.map((u) => u._id);
      filter.$or = [{ memberId: { $in: userIds } }, { planName: safeRegex }];
    }

    const allMatches = await Membership.find(filter)
      .populate("memberId", "name email mobile isActive")
      .sort({ createdAt: -1 });

    const allForSummary = await Membership.find().select("price paidAmount paymentStatus");

    let enriched = await attachPaymentsToMemberships(allMatches, (ms) =>
      ms.memberId ? ms.memberId.isActive : false
    );

    if (status) {
      enriched = enriched.filter((ms) => ms.status.toLowerCase() === status.toLowerCase());
    }

    let totalCollected = 0;
    let totalPending = 0;
    for (const ms of allForSummary) {
      const { paidAmount, pendingAmount } = derivePaymentAmounts(ms, null);
      totalCollected += paidAmount;
      totalPending += pendingAmount;
    }

    const total = enriched.length;
    const paginated = enriched.slice(offset, offset + limit);

    return res.status(200).json({
      success: true,
      data: paginated,
      summary: {
        totalCollected,
        totalPending,
      },
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    });
  } catch (error) {
    console.error("Get all memberships error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Unable to fetch memberships.",
    });
  }
}

/**
 * GET /api/memberships/me (Member)
 * View only the authenticated member's memberships along with paid & pending amounts.
 */
async function getMyMemberships(req, res) {
  try {
    const memberships = await Membership.find({ memberId: req.user._id }).sort({
      startDate: -1,
      createdAt: -1,
    });

    const formatted = await attachPaymentsToMemberships(memberships, () => req.user.isActive);

    return res.status(200).json({
      success: true,
      data: formatted,
    });
  } catch (error) {
    console.error("Get my memberships error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Unable to fetch your memberships.",
    });
  }
}

/**
 * GET /api/memberships/member/:id (Admin)
 * View membership history for a specific member.
 */
async function getMemberMemberships(req, res) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid member ID.",
      });
    }

    const member = await User.findOne({ _id: id, role: "member" });
    if (!member) {
      return res.status(404).json({
        success: false,
        message: "Member not found.",
      });
    }

    const memberships = await Membership.find({ memberId: id }).sort({
      startDate: -1,
      createdAt: -1,
    });

    const formatted = await attachPaymentsToMemberships(memberships, () => member.isActive);

    return res.status(200).json({
      success: true,
      data: formatted,
    });
  } catch (error) {
    console.error("Get member memberships error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Unable to fetch member memberships.",
    });
  }
}

/**
 * POST /api/memberships/:id/renew (Admin)
 * Create a new membership record for renewal without overwriting history.
 */
async function renewMembership(req, res) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid membership ID.",
      });
    }

    const existingMembership = await Membership.findById(id);
    if (!existingMembership) {
      return res.status(404).json({
        success: false,
        message: "Membership record not found.",
      });
    }

    const member = await User.findById(existingMembership.memberId);
    if (!member || !member.isActive) {
      return res.status(400).json({
        success: false,
        message: "Cannot renew membership for an inactive or missing member.",
      });
    }

    const requestedPlanId = req.body.planId
      ? Number(req.body.planId)
      : existingMembership.planId;

    const db = await getSqliteDb();
    const plan = await db.get("SELECT * FROM plans WHERE plan_id = ?", [requestedPlanId]);

    if (!plan || plan.is_active !== 1) {
      return res.status(400).json({
        success: false,
        message: "Selected membership plan is not available or inactive.",
      });
    }

    const paymentEval = resolvePaymentInput(
      plan.price,
      req.body.paidAmount ?? 0,
      req.body.paymentMethod ?? null
    );
    if (paymentEval.error) {
      return res.status(400).json({ success: false, message: paymentEval.error });
    }

    const now = new Date();
    const existingEval = evaluateMembership(existingMembership, member.isActive, now);

    const newStartDate =
      existingEval.status === "Active"
        ? new Date(existingMembership.expiryDate)
        : parseKolkataStartOfDay(now);

    const newExpiryDate = calculateExpiry(newStartDate, plan.duration_days);

    const hasOverlap = await hasOverlappingConfirmedMembership(
      member._id,
      newStartDate,
      newExpiryDate
    );

    if (hasOverlap) {
      return res.status(409).json({
        success: false,
        message: "A confirmed renewal already covers this upcoming period.",
      });
    }

    const renewedMembership = await Membership.create({
      memberId: member._id,
      planId: plan.plan_id,
      planName: plan.plan_name,
      durationDays: plan.duration_days,
      price: plan.price,
      paidAmount: paymentEval.paidAmount,
      startDate: newStartDate,
      expiryDate: newExpiryDate,
      paymentStatus: paymentEval.status,
    });

    const payment = await Payment.create({
      memberId: member._id,
      membershipId: renewedMembership._id,
      amount: plan.price,
      paidAmount: paymentEval.paidAmount,
      paymentMethod: paymentEval.paymentMethod,
      status: paymentEval.status,
      paymentDate: paymentEval.paidAmount > 0 ? new Date() : null,
      referenceNumber: String(req.body.referenceNumber || "").trim(),
    });

    return res.status(201).json({
      success: true,
      message: "Membership renewed successfully.",
      data: {
        membership: formatMembershipWithStatus(renewedMembership, member.isActive, payment),
        paymentId: payment._id,
      },
    });
  } catch (error) {
    console.error("Renew membership error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Unable to renew membership.",
    });
  }
}

/**
 * PUT /api/memberships/:id/payment (Admin)
 * Edit paidAmount (supports half/partial payment, full payment, or resetting to 0),
 * paymentMethod, and referenceNumber directly from Memberships, and keep Payment synced.
 */
async function updateMembershipPayment(req, res) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid membership ID.",
      });
    }

    const membership = await Membership.findById(id).populate(
      "memberId",
      "name email mobile isActive"
    );
    if (!membership) {
      return res.status(404).json({
        success: false,
        message: "Membership record not found.",
      });
    }

    const { paidAmount: rawPaidAmount, paymentMethod = null, referenceNumber = "" } = req.body;
    if (rawPaidAmount === undefined || rawPaidAmount === null || rawPaidAmount === "") {
      return res.status(400).json({
        success: false,
        message: "Paid amount is required.",
      });
    }

    const paymentEval = resolvePaymentInput(membership.price, rawPaidAmount, paymentMethod);
    if (paymentEval.error) {
      return res.status(400).json({
        success: false,
        message: paymentEval.error,
      });
    }

    if (paymentEval.status === "Paid") {
      const memberObjectId = membership.memberId._id || membership.memberId;
      const hasOverlap = await hasOverlappingConfirmedMembership(
        memberObjectId,
        membership.startDate,
        membership.expiryDate,
        membership._id
      );
      if (hasOverlap) {
        return res.status(409).json({
          success: false,
          message: "Member already has another confirmed Paid membership overlapping this date range.",
        });
      }
    }

    membership.paidAmount = paymentEval.paidAmount;
    membership.paymentStatus = paymentEval.status;
    await membership.save();

    let payment = await Payment.findOne({ membershipId: membership._id });
    if (!payment) {
      payment = await Payment.create({
        memberId: membership.memberId._id || membership.memberId,
        membershipId: membership._id,
        amount: membership.price,
        paidAmount: paymentEval.paidAmount,
        paymentMethod: paymentEval.paymentMethod,
        status: paymentEval.status,
        paymentDate: paymentEval.paidAmount > 0 ? new Date() : null,
        referenceNumber: String(referenceNumber || "").trim(),
      });
    } else {
      payment.amount = membership.price;
      payment.paidAmount = paymentEval.paidAmount;
      payment.status = paymentEval.status;
      payment.paymentMethod = paymentEval.paidAmount > 0 ? paymentEval.paymentMethod : null;
      payment.paymentDate = paymentEval.paidAmount > 0 ? new Date() : null;
      payment.referenceNumber =
        paymentEval.paidAmount > 0 ? String(referenceNumber || "").trim() : "";
      await payment.save();
    }

    const memberActive = membership.memberId ? membership.memberId.isActive : true;

    return res.status(200).json({
      success: true,
      message:
        paymentEval.status === "Paid"
          ? "Full payment recorded and membership activated."
          : paymentEval.status === "Partial"
          ? "Partial payment updated successfully."
          : "Payment reset to Pending.",
      data: formatMembershipWithStatus(membership, memberActive, payment),
    });
  } catch (error) {
    console.error("Update membership payment error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Unable to update membership payment.",
    });
  }
}

module.exports = {
  assignMembership,
  getAllMemberships,
  getMyMemberships,
  getMemberMemberships,
  renewMembership,
  updateMembershipPayment,
  formatMembershipWithStatus,
  derivePaymentAmounts,
};
