const { getSqliteDb } = require("../config/sqlite");
const { parsePagination } = require("../utils/validators");

/**
 * GET /api/plans
 * List membership plans from SQLite with search, price filter, sorting, and LIMIT/OFFSET pagination.
 */
async function getPlans(req, res) {
  try {
    const db = await getSqliteDb();
    const {
      search = "",
      status = "",
      minPrice = "",
      maxPrice = "",
      sortBy = "plan_id",
      order = "asc",
    } = req.query;
    const { page, limit, offset } = parsePagination(req.query);

    const conditions = [];
    const params = [];

    if (search.trim()) {
      conditions.push("(plan_name LIKE ? OR description LIKE ?)");
      const likeTerm = `%${search.trim()}%`;
      params.push(likeTerm, likeTerm);
    }

    if (status === "active") {
      conditions.push("is_active = ?");
      params.push(1);
    } else if (status === "inactive") {
      conditions.push("is_active = ?");
      params.push(0);
    }

    if (minPrice !== "") {
      const minVal = Number(minPrice);
      if (Number.isNaN(minVal) || minVal < 0) {
        return res.status(400).json({ success: false, message: "Invalid minPrice parameter." });
      }
      conditions.push("price >= ?");
      params.push(minVal);
    }

    if (maxPrice !== "") {
      const maxVal = Number(maxPrice);
      if (Number.isNaN(maxVal) || maxVal < 0) {
        return res.status(400).json({ success: false, message: "Invalid maxPrice parameter." });
      }
      conditions.push("price <= ?");
      params.push(maxVal);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    const allowedSortMap = {
      plan_id: "plan_id",
      plan_name: "plan_name",
      duration_days: "duration_days",
      price: "price",
    };
    const sortColumn = allowedSortMap[sortBy] || "plan_id";
    const sortDirection = order === "desc" ? "DESC" : "ASC";

    const countRow = await db.get(`SELECT COUNT(*) AS total FROM plans ${whereClause}`, params);
    const total = countRow ? countRow.total : 0;

    const plans = await db.all(
      `SELECT * FROM plans ${whereClause} ORDER BY ${sortColumn} ${sortDirection} LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    return res.status(200).json({
      success: true,
      data: plans,
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    });
  } catch (error) {
    console.error("Get plans error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Unable to fetch membership plans.",
    });
  }
}

/**
 * GET /api/plans/:id
 * Fetch a single membership plan by SQLite plan_id.
 */
async function getPlanById(req, res) {
  try {
    const planId = Number(req.params.id);
    if (!Number.isInteger(planId) || planId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid plan ID.",
      });
    }

    const db = await getSqliteDb();
    const plan = await db.get("SELECT * FROM plans WHERE plan_id = ?", [planId]);

    if (!plan) {
      return res.status(404).json({
        success: false,
        message: "Membership plan not found.",
      });
    }

    return res.status(200).json({
      success: true,
      data: plan,
    });
  } catch (error) {
    console.error("Get plan by ID error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Unable to fetch membership plan.",
    });
  }
}

/**
 * POST /api/plans (Admin)
 * Insert a new membership plan into SQLite using parameterized SQL.
 */
async function createPlan(req, res) {
  try {
    const { plan_name, duration_days, price, description = "" } = req.body;

    if (!plan_name || !String(plan_name).trim()) {
      return res.status(400).json({
        success: false,
        message: "Plan name is required.",
      });
    }

    const duration = Number(duration_days);
    const planPrice = Number(price);

    if (!Number.isInteger(duration) || duration <= 0) {
      return res.status(400).json({
        success: false,
        message: "Duration days must be a positive whole number.",
      });
    }

    if (!Number.isFinite(planPrice) || planPrice <= 0) {
      return res.status(400).json({
        success: false,
        message: "Price must be a positive number.",
      });
    }

    const db = await getSqliteDb();
    const result = await db.run(
      "INSERT INTO plans (plan_name, duration_days, price, description, is_active) VALUES (?, ?, ?, ?, 1)",
      [String(plan_name).trim(), duration, Math.round(planPrice), String(description).trim()]
    );

    const createdPlan = await db.get("SELECT * FROM plans WHERE plan_id = ?", [result.lastID]);

    return res.status(201).json({
      success: true,
      message: "Membership plan created successfully.",
      data: createdPlan,
    });
  } catch (error) {
    console.error("Create plan error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Unable to create membership plan.",
    });
  }
}

/**
 * PUT /api/plans/:id (Admin)
 * Update an existing SQLite membership plan.
 */
async function updatePlan(req, res) {
  try {
    const planId = Number(req.params.id);
    if (!Number.isInteger(planId) || planId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid plan ID.",
      });
    }

    const db = await getSqliteDb();
    const existing = await db.get("SELECT * FROM plans WHERE plan_id = ?", [planId]);

    if (!existing) {
      return res.status(404).json({
        success: false,
        message: "Membership plan not found.",
      });
    }

    const nextName =
      req.body.plan_name !== undefined ? String(req.body.plan_name).trim() : existing.plan_name;
    const nextDuration =
      req.body.duration_days !== undefined ? Number(req.body.duration_days) : existing.duration_days;
    const nextPrice = req.body.price !== undefined ? Number(req.body.price) : existing.price;
    const nextDescription =
      req.body.description !== undefined
        ? String(req.body.description).trim()
        : existing.description || "";
    const nextActive =
      req.body.is_active !== undefined ? (req.body.is_active ? 1 : 0) : existing.is_active;

    if (!nextName) {
      return res.status(400).json({ success: false, message: "Plan name cannot be empty." });
    }
    if (!Number.isInteger(nextDuration) || nextDuration <= 0) {
      return res
        .status(400)
        .json({ success: false, message: "Duration days must be a positive whole number." });
    }
    if (!Number.isFinite(nextPrice) || nextPrice <= 0) {
      return res.status(400).json({ success: false, message: "Price must be a positive number." });
    }

    await db.run(
      "UPDATE plans SET plan_name = ?, duration_days = ?, price = ?, description = ?, is_active = ? WHERE plan_id = ?",
      [nextName, nextDuration, Math.round(nextPrice), nextDescription, nextActive, planId]
    );

    const updatedPlan = await db.get("SELECT * FROM plans WHERE plan_id = ?", [planId]);

    return res.status(200).json({
      success: true,
      message: "Membership plan updated successfully.",
      data: updatedPlan,
    });
  } catch (error) {
    console.error("Update plan error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Unable to update membership plan.",
    });
  }
}

/**
 * DELETE /api/plans/:id (Admin)
 * Logical deactivation of a membership plan in SQLite.
 */
async function deactivatePlan(req, res) {
  try {
    const planId = Number(req.params.id);
    if (!Number.isInteger(planId) || planId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid plan ID.",
      });
    }

    const db = await getSqliteDb();
    const existing = await db.get("SELECT * FROM plans WHERE plan_id = ?", [planId]);

    if (!existing) {
      return res.status(404).json({
        success: false,
        message: "Membership plan not found.",
      });
    }

    await db.run("UPDATE plans SET is_active = 0 WHERE plan_id = ?", [planId]);
    const updated = await db.get("SELECT * FROM plans WHERE plan_id = ?", [planId]);

    return res.status(200).json({
      success: true,
      message: "Membership plan deactivated successfully.",
      data: updated,
    });
  } catch (error) {
    console.error("Deactivate plan error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Unable to deactivate membership plan.",
    });
  }
}

module.exports = {
  getPlans,
  getPlanById,
  createPlan,
  updatePlan,
  deactivatePlan,
};
