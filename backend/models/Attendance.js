const mongoose = require("mongoose");

const attendanceSchema = new mongoose.Schema({
  memberId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
  },
  attendanceDate: {
    type: String,
    required: true,
    match: [/^\d{4}-\d{2}-\d{2}$/, "Attendance date must be in YYYY-MM-DD format"],
  },
  checkInTime: {
    type: Date,
    required: true,
    default: Date.now,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

// Prevent duplicate attendance entries for the same member on the same calendar date
attendanceSchema.index({ memberId: 1, attendanceDate: 1 }, { unique: true });

module.exports = mongoose.model("Attendance", attendanceSchema);
