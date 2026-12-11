const mongoose = require("mongoose");

function isValidEmail(email) {
  return typeof email === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

function isValidMobile(mobile) {
  return typeof mobile === "string" && /^[0-9]{10}$/.test(mobile.trim());
}

function isValidObjectId(id) {
  return mongoose.Types.ObjectId.isValid(id);
}

/**
 * Escape special regex characters in user search input to prevent regex errors/injection.
 */
function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function parsePagination(query) {
  const limit = Math.min(100, Math.max(1, parseInt(query.limit, 10) || 10));
  const rawOffset = parseInt(query.offset, 10);
  if (query.offset !== undefined && !Number.isNaN(rawOffset) && rawOffset >= 0) {
    const page = Math.floor(rawOffset / limit) + 1;
    return { page, limit, offset: rawOffset };
  }
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const offset = (page - 1) * limit;
  return { page, limit, offset };
}

module.exports = {
  isValidEmail,
  isValidMobile,
  isValidObjectId,
  escapeRegex,
  parsePagination,
};
