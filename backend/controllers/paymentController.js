const Payment = require("../models/Payment");
const Membership = require("../models/Membership");
const User = require("../models/User");
const { isValidObjectId, escapeRegex, parsePagination } = require("../utils/validators");

const ALLOWED_METHODS = ["Cash", "UPI", "Card"];
const ALLOWED_STATUSES = ["Pending", "Partial", "Paid"];

function getEffectivePaid(payment) {
  if (typeof payment.paidAmount === "number") {
    return Math.max(0, Math.min(payment.amount, payment.paidAmount));
  }
  return payment.status === "Paid" ? payment.amount : 0;
}

/**
 * POST /api/payments (Admin)
 * Create a payment record for a membership if one does not already exist.
 * Always derives total fee from the database membership record.
 */
async function createPayment(req, res) {
  try {
    const {
      membershipId,
      paidAmount: rawPaidAmount,
      paymentMethod = null,
      status = "Pending",
      referenceNumber = "",
    } = req.body;

    if (!isValidObjectId(membershipId)) {
      return res.status(400).json({
        success: false,
        message: "Valid membershipId is required.",
      });
    }

    if (!ALLOWED_STATUSES.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment status. Allowed values: Pending, Partial, Paid.",
      });
    }

    const membership = await Membership.findById(membershipId);
    if (!membership) {
      return res.status(404).json({
        success: false,
        message: "Membership record not found.",
      });
    }

    const existingPayment = await Payment.findOne({ membershipId: membership._id });
    if (existingPayment) {
      return res.status(409).json({
        success: false,
        message: "A payment record already exists for this membership.",
      });
    }

    let paidAmount = 0;
    if (rawPaidAmount !== undefined && rawPaidAmount !== null && rawPaidAmount !== "") {
      paidAmount = Number(rawPaidAmount);
      if (!Number.isFinite(paidAmount) || paidAmount < 0 || paidAmount > membership.price) {
        return res.status(400).json({
          success: false,
          message: `Paid amount must be between 0 and ${membership.price}.`,
        });
      }
      paidAmount = Math.round(paidAmount);
    } else if (status === "Paid") {
      paidAmount = membership.price;
    }

    const computedStatus =
      paidAmount >= membership.price ? "Paid" : paidAmount > 0 ? "Partial" : "Pending";

    if (paidAmount > 0 && !ALLOWED_METHODS.includes(paymentMethod)) {
      return res.status(400).json({
        success: false,
        message: "Payment method (Cash, UPI, or Card) is required when paid amount > 0.",
      });
    }

    if (paymentMethod !== null && paymentMethod !== "" && !ALLOWED_METHODS.includes(paymentMethod)) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment method. Allowed values: Cash, UPI, Card.",
      });
    }

    const payment = await Payment.create({
      memberId: membership.memberId,
      membershipId: membership._id,
      amount: membership.price,
      paidAmount,
      paymentMethod: paidAmount > 0 ? paymentMethod : null,
      status: computedStatus,
      paymentDate: paidAmount > 0 ? new Date() : null,
      referenceNumber: String(referenceNumber || "").trim(),
    });

    membership.paidAmount = paidAmount;
    membership.paymentStatus = computedStatus;
    await membership.save();

    return res.status(201).json({
      success: true,
      message: "Payment record created successfully.",
      data: payment,
    });
  } catch (error) {
    console.error("Create payment error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Unable to create payment record.",
    });
  }
}

/**
 * GET /api/payments (Admin)
 * List payments with search, filtering, sorting, pagination, and totals.
 */
async function getPayments(req, res) {
  try {
    const {
      search = "",
      status = "",
      method = "",
      date = "",
      minAmount = "",
      maxAmount = "",
      memberId = "",
      sortBy = "createdAt",
      order = "desc",
    } = req.query;
    const { page, limit, offset } = parsePagination(req.query);

    const filter = {};

    if (status) {
      if (!ALLOWED_STATUSES.includes(status)) {
        return res.status(400).json({
          success: false,
          message: "Invalid status filter. Allowed: Pending, Partial, Paid.",
        });
      }
      filter.status = status;
    }

    if (method) {
      if (!ALLOWED_METHODS.includes(method)) {
        return res.status(400).json({
          success: false,
          message: "Invalid payment method filter. Allowed: Cash, UPI, Card.",
        });
      }
      filter.paymentMethod = method;
    }

    if (minAmount !== "" || maxAmount !== "") {
      filter.amount = {};
      if (minAmount !== "") {
        const minVal = Number(minAmount);
        if (Number.isNaN(minVal) || minVal < 0) {
          return res.status(400).json({ success: false, message: "Invalid minAmount." });
        }
        filter.amount.$gte = minVal;
      }
      if (maxAmount !== "") {
        const maxVal = Number(maxAmount);
        if (Number.isNaN(maxVal) || maxVal < 0) {
          return res.status(400).json({ success: false, message: "Invalid maxAmount." });
        }
        filter.amount.$lte = maxVal;
      }
    }

    if (date.trim()) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date.trim())) {
        return res.status(400).json({
          success: false,
          message: "Invalid date format. Use YYYY-MM-DD.",
        });
      }
      const start = new Date(`${date.trim()}T00:00:00+05:30`);
      const end = new Date(`${date.trim()}T23:59:59.999+05:30`);
      filter.$or = [
        { paymentDate: { $gte: start, $lte: end } },
        { paymentDate: null, createdAt: { $gte: start, $lte: end } },
      ];
    }

    if (memberId.trim()) {
      if (!isValidObjectId(memberId.trim())) {
        return res.status(400).json({ success: false, message: "Invalid memberId." });
      }
      filter.memberId = memberId.trim();
    } else if (search.trim()) {
      const safeRegex = new RegExp(escapeRegex(search.trim()), "i");
      const matchingUsers = await User.find({
        role: "member",
        $or: [{ name: safeRegex }, { mobile: safeRegex }, { email: safeRegex }],
      }).select("_id");
      const searchOr = [
        { memberId: { $in: matchingUsers.map((u) => u._id) } },
        { referenceNumber: safeRegex },
      ];
      if (filter.$or) {
        filter.$and = [{ $or: filter.$or }, { $or: searchOr }];
        delete filter.$or;
      } else {
        filter.$or = searchOr;
      }
    }

    const allowedSortFields = ["amount", "paymentDate", "createdAt"];
    const sortField = allowedSortFields.includes(sortBy) ? sortBy : "createdAt";
    const sortDirection = order === "asc" ? 1 : -1;

    const payments = await Payment.find(filter)
      .populate("memberId", "name email mobile")
      .populate("membershipId", "planName durationDays startDate expiryDate paymentStatus paidAmount")
      .sort({ [sortField]: sortDirection })
      .skip(offset)
      .limit(limit);

    const total = await Payment.countDocuments(filter);
    const allPaymentsForTotals = await Payment.find().select("amount paidAmount status");

    const enrichedPayments = payments.map((p) => {
      const plain = p.toObject();
      const paid = getEffectivePaid(plain);
      return {
        ...plain,
        paidAmount: paid,
        pendingAmount: Math.max(0, plain.amount - paid),
      };
    });

    let totalCollected = 0;
    let totalPending = 0;
    for (const item of allPaymentsForTotals) {
      const paid = getEffectivePaid(item);
      totalCollected += paid;
      totalPending += Math.max(0, item.amount - paid);
    }

    return res.status(200).json({
      success: true,
      data: enrichedPayments,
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
    console.error("Get payments error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Unable to fetch payment records.",
    });
  }
}

/**
 * GET /api/payments/me (Member)
 * View only the authenticated member's payment history.
 */
async function getMyPayments(req, res) {
  try {
    const payments = await Payment.find({ memberId: req.user._id })
      .populate("membershipId", "planName durationDays startDate expiryDate paymentStatus")
      .sort({ createdAt: -1 });

    const enriched = payments.map((p) => {
      const plain = p.toObject();
      const paid = getEffectivePaid(plain);
      return {
        ...plain,
        paidAmount: paid,
        pendingAmount: Math.max(0, plain.amount - paid),
      };
    });

    return res.status(200).json({
      success: true,
      data: enriched,
    });
  } catch (error) {
    console.error("Get my payments error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Unable to fetch your payment history.",
    });
  }
}

/**
 * GET /api/payments/:id (Admin or owner Member)
 * Fetch a single payment record.
 */
async function getPaymentById(req, res) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment ID.",
      });
    }

    const payment = await Payment.findById(id)
      .populate("memberId", "name email mobile")
      .populate("membershipId", "planName durationDays startDate expiryDate paymentStatus");

    if (!payment) {
      return res.status(404).json({
        success: false,
        message: "Payment record not found.",
      });
    }

    if (
      req.user.role !== "admin" &&
      payment.memberId._id.toString() !== req.user._id.toString()
    ) {
      return res.status(403).json({
        success: false,
        message: "Access forbidden. You can only view your own payments.",
      });
    }

    const plain = payment.toObject();
    const paid = getEffectivePaid(plain);

    return res.status(200).json({
      success: true,
      data: {
        ...plain,
        paidAmount: paid,
        pendingAmount: Math.max(0, plain.amount - paid),
      },
    });
  } catch (error) {
    console.error("Get payment by ID error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Unable to fetch payment details.",
    });
  }
}

/**
 * PUT /api/payments/:id (Admin)
 * Update/confirm a payment (supports editable partial/half payment or full Paid).
 */
async function confirmPayment(req, res) {
  try {
    const { id } = req.params;
    const { paidAmount: rawPaidAmount, paymentMethod, referenceNumber = "" } = req.body;

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment ID.",
      });
    }

    const payment = await Payment.findById(id);
    if (!payment) {
      return res.status(404).json({
        success: false,
        message: "Payment record not found.",
      });
    }

    const membership = await Membership.findById(payment.membershipId);
    if (!membership) {
      return res.status(404).json({
        success: false,
        message: "Linked membership record not found.",
      });
    }

    let nextPaidAmount;
    if (rawPaidAmount === undefined || rawPaidAmount === null || rawPaidAmount === "") {
      if (payment.status === "Paid") {
        return res.status(409).json({
          success: false,
          message: "This payment has already been confirmed.",
        });
      }
      nextPaidAmount = payment.amount;
    } else {
      nextPaidAmount = Number(rawPaidAmount);
      if (!Number.isFinite(nextPaidAmount) || nextPaidAmount < 0 || nextPaidAmount > payment.amount) {
        return res.status(400).json({
          success: false,
          message: `Paid amount must be between 0 and ${payment.amount}.`,
        });
      }
      nextPaidAmount = Math.round(nextPaidAmount);
    }

    if (nextPaidAmount > 0 && !ALLOWED_METHODS.includes(paymentMethod)) {
      return res.status(400).json({
        success: false,
        message: "Please select a valid payment method: Cash, UPI, or Card.",
      });
    }

    const nextStatus =
      nextPaidAmount >= payment.amount ? "Paid" : nextPaidAmount > 0 ? "Partial" : "Pending";

    payment.paidAmount = nextPaidAmount;
    payment.status = nextStatus;
    payment.paymentMethod = nextPaidAmount > 0 ? paymentMethod : null;
    payment.paymentDate = nextPaidAmount > 0 ? new Date() : null;
    payment.referenceNumber = nextPaidAmount > 0 ? String(referenceNumber || "").trim() : "";
    await payment.save();

    membership.paidAmount = nextPaidAmount;
    membership.paymentStatus = nextStatus;
    await membership.save();

    const updatedPayment = await Payment.findById(payment._id)
      .populate("memberId", "name email mobile")
      .populate("membershipId", "planName durationDays startDate expiryDate paymentStatus");

    const plain = updatedPayment.toObject();
    return res.status(200).json({
      success: true,
      message:
        nextStatus === "Paid"
          ? "Payment confirmed and membership activated."
          : nextStatus === "Partial"
          ? "Partial payment updated."
          : "Payment reset to Pending.",
      data: {
        ...plain,
        paidAmount: nextPaidAmount,
        pendingAmount: Math.max(0, plain.amount - nextPaidAmount),
      },
    });
  } catch (error) {
    console.error("Confirm payment error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Unable to update payment.",
    });
  }
}

module.exports = {
  createPayment,
  getPayments,
  getMyPayments,
  getPaymentById,
  confirmPayment,
};
