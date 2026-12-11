const bcrypt = require("bcrypt");
const User = require("../models/User");
const { sanitizeUser } = require("./authController");
const {
  isValidEmail,
  isValidMobile,
  isValidObjectId,
  escapeRegex,
  parsePagination,
} = require("../utils/validators");

/**
 * POST /api/members (Admin)
 * Create a new gym member account using the User model.
 */
async function createMember(req, res) {
  try {
    const { name, email, mobile, password } = req.body;

    if (!name || !email || !mobile || !password) {
      return res.status(400).json({
        success: false,
        message: "Name, email, mobile number, and password are required.",
      });
    }

    if (String(name).trim().length < 2) {
      return res.status(400).json({
        success: false,
        message: "Name must be at least 2 characters.",
      });
    }

    if (!isValidEmail(email)) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid email address.",
      });
    }

    if (!isValidMobile(mobile)) {
      return res.status(400).json({
        success: false,
        message: "Mobile number must be exactly 10 digits.",
      });
    }

    if (String(password).length < 6) {
      return res.status(400).json({
        success: false,
        message: "Password must be at least 6 characters long.",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const normalizedMobile = mobile.trim();

    const duplicate = await User.findOne({
      $or: [{ email: normalizedEmail }, { mobile: normalizedMobile }],
    });

    if (duplicate) {
      return res.status(409).json({
        success: false,
        message:
          duplicate.email === normalizedEmail
            ? "A user with this email already exists."
            : "A user with this mobile number already exists.",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const member = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      mobile: normalizedMobile,
      password: hashedPassword,
      role: "member",
      isActive: true,
    });

    return res.status(201).json({
      success: true,
      message: "Member created successfully.",
      data: sanitizeUser(member),
    });
  } catch (error) {
    console.error("Create member error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Unable to create member.",
    });
  }
}

/**
 * GET /api/members (Admin)
 * Search, filter, sort, and paginate gym member records using Mongoose.
 */
async function getMembers(req, res) {
  try {
    const { search = "", status = "", sortBy = "createdAt", order = "desc" } = req.query;
    const { page, limit, offset } = parsePagination(req.query);

    const filter = { role: "member" };

    if (search.trim()) {
      const safeRegex = new RegExp(escapeRegex(search.trim()), "i");
      filter.$or = [{ name: safeRegex }, { mobile: safeRegex }, { email: safeRegex }];
    }

    if (status === "active") {
      filter.isActive = true;
    } else if (status === "inactive") {
      filter.isActive = false;
    } else if (status !== "") {
      return res.status(400).json({
        success: false,
        message: "Invalid status filter. Allowed values: active, inactive.",
      });
    }

    const allowedSortFields = ["name", "createdAt"];
    const sortField = allowedSortFields.includes(sortBy) ? sortBy : "createdAt";
    const sortDirection = order === "asc" ? 1 : -1;

    const members = await User.find(filter)
      .select("-password")
      .sort({ [sortField]: sortDirection })
      .skip(offset)
      .limit(limit);

    const total = await User.countDocuments(filter);

    return res.status(200).json({
      success: true,
      data: members,
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    });
  } catch (error) {
    console.error("Get members error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Unable to fetch members.",
    });
  }
}

/**
 * GET /api/members/:id (Admin)
 * Retrieve a single gym member by ID.
 */
async function getMemberById(req, res) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid member ID.",
      });
    }

    const member = await User.findOne({ _id: id, role: "member" }).select("-password");
    if (!member) {
      return res.status(404).json({
        success: false,
        message: "Member not found.",
      });
    }

    return res.status(200).json({
      success: true,
      data: member,
    });
  } catch (error) {
    console.error("Get member by ID error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Unable to fetch member details.",
    });
  }
}

/**
 * PUT /api/members/:id (Admin)
 * Update member details or reactivate/deactivate account.
 */
async function updateMember(req, res) {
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

    const { name, email, mobile, isActive } = req.body;
    const updates = {};

    if (name !== undefined) {
      if (String(name).trim().length < 2) {
        return res.status(400).json({
          success: false,
          message: "Name must be at least 2 characters.",
        });
      }
      updates.name = String(name).trim();
    }

    if (email !== undefined) {
      if (!isValidEmail(email)) {
        return res.status(400).json({
          success: false,
          message: "Please provide a valid email address.",
        });
      }
      const normalizedEmail = email.trim().toLowerCase();
      const existingEmail = await User.findOne({
        email: normalizedEmail,
        _id: { $ne: id },
      });
      if (existingEmail) {
        return res.status(409).json({
          success: false,
          message: "Another user is already using this email address.",
        });
      }
      updates.email = normalizedEmail;
    }

    if (mobile !== undefined) {
      if (!isValidMobile(mobile)) {
        return res.status(400).json({
          success: false,
          message: "Mobile number must be exactly 10 digits.",
        });
      }
      const normalizedMobile = mobile.trim();
      const existingMobile = await User.findOne({
        mobile: normalizedMobile,
        _id: { $ne: id },
      });
      if (existingMobile) {
        return res.status(409).json({
          success: false,
          message: "Another user is already using this mobile number.",
        });
      }
      updates.mobile = normalizedMobile;
    }

    if (typeof isActive === "boolean") {
      updates.isActive = isActive;
    }

    const updated = await User.findByIdAndUpdate(id, updates, { new: true }).select("-password");

    return res.status(200).json({
      success: true,
      message: "Member updated successfully.",
      data: updated,
    });
  } catch (error) {
    console.error("Update member error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Unable to update member.",
    });
  }
}

/**
 * DELETE /api/members/:id (Admin)
 * Logical deletion: deactivates the member while preserving history.
 */
async function deactivateMember(req, res) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid member ID.",
      });
    }

    const deactivated = await User.findOneAndUpdate(
      { _id: id, role: "member" },
      { isActive: false },
      { new: true }
    ).select("-password");

    if (!deactivated) {
      return res.status(404).json({
        success: false,
        message: "Member not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Member deactivated successfully.",
      data: deactivated,
    });
  } catch (error) {
    console.error("Deactivate member error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Unable to deactivate member.",
    });
  }
}

module.exports = {
  createMember,
  getMembers,
  getMemberById,
  updateMember,
  deactivateMember,
};
