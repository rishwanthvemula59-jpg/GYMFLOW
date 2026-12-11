const fs = require("fs");
const path = require("path");
const User = require("../models/User");
const Membership = require("../models/Membership");
const Attendance = require("../models/Attendance");
const Payment = require("../models/Payment");
const { getKolkataDateString } = require("../utils/calculateExpiry");
const {
  REPORTS_DIR,
  resolveSafeReportPath,
  buildReportContent,
} = require("../utils/generateReport");
const { LOG_FILE_PATH } = require("../middleware/logger");

const ALLOWED_REPORT_TYPES = ["member", "attendance", "payment", "membership"];
const ALLOWED_FORMATS = ["txt", "csv"];

/**
 * POST /api/reports (Admin)
 * Fetch real database records and save a .txt or .csv report file
 * inside backend/reports/ using callback-based fs.mkdir(), fs.writeFile(), and fs.stat().
 */
async function generateReport(req, res) {
  try {
    const { type, format = "txt", date = "", filename = "" } = req.body;

    if (!ALLOWED_REPORT_TYPES.includes(type)) {
      return res.status(400).json({
        success: false,
        message: "Invalid report type. Allowed: member, attendance, payment, membership.",
      });
    }

    if (!ALLOWED_FORMATS.includes(format)) {
      return res.status(400).json({
        success: false,
        message: "Invalid report format. Allowed: txt, csv.",
      });
    }

    const reportDate = date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : getKolkataDateString();
    const defaultName = `${type}_report_${reportDate}_${Date.now()}.${format}`;
    const targetName = filename.trim() ? filename.trim() : defaultName;

    let safeTarget;
    try {
      safeTarget = resolveSafeReportPath(targetName);
    } catch (err) {
      return res.status(400).json({
        success: false,
        message: err.message,
      });
    }

    // Fetch live records from MongoDB before writing the report file
    const members = await User.find({ role: "member" }).select("-password").sort({ name: 1 });
    const memberships = await Membership.find()
      .populate("memberId", "name mobile isActive")
      .sort({ createdAt: -1 });

    const attendanceFilter = type === "attendance" ? { attendanceDate: reportDate } : {};
    const attendance = await Attendance.find(attendanceFilter)
      .populate("memberId", "name mobile")
      .sort({ checkInTime: 1 });

    const payments = await Payment.find()
      .populate("memberId", "name mobile")
      .populate("membershipId", "planName")
      .sort({ createdAt: -1 });

    const content = buildReportContent({
      type,
      format,
      dateStr: reportDate,
      members,
      memberships,
      attendance,
      payments,
    });

    fs.mkdir(REPORTS_DIR, { recursive: true }, (mkdirError) => {
      if (mkdirError) {
        return res.status(500).json({
          success: false,
          message: "Unable to create reports directory.",
        });
      }

      fs.writeFile(safeTarget.fullPath, content, "utf8", (writeError) => {
        if (writeError) {
          return res.status(500).json({
            success: false,
            message: "Unable to write report file.",
          });
        }

        fs.stat(safeTarget.fullPath, (statError, stats) => {
          if (statError) {
            return res.status(500).json({
              success: false,
              message: "Report created, but unable to read file details.",
            });
          }

          return res.status(201).json({
            success: true,
            message: "Report generated successfully.",
            data: {
              filename: safeTarget.filename,
              size: stats.size,
              modifiedAt: stats.mtime,
              type,
              format,
            },
          });
        });
      });
    });
  } catch (error) {
    console.error("Generate report error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Unable to generate report.",
    });
  }
}

/**
 * GET /api/reports (Admin)
 * List generated report files using callback-based fs.mkdir(), fs.readdir(), and fs.stat().
 */
function listReports(req, res) {
  fs.mkdir(REPORTS_DIR, { recursive: true }, (mkdirError) => {
    if (mkdirError) {
      return res.status(500).json({
        success: false,
        message: "Unable to access reports directory.",
      });
    }

    fs.readdir(REPORTS_DIR, (readDirError, entries) => {
      if (readDirError) {
        return res.status(500).json({
          success: false,
          message: "Unable to list report files.",
        });
      }

      const reportFiles = entries.filter((entry) => /\.(txt|csv)$/i.test(entry));
      if (reportFiles.length === 0) {
        return res.status(200).json({
          success: true,
          data: [],
        });
      }

      const reports = [];
      let index = 0;

      // Read file metadata sequentially with callbacks so the logic is easy to follow
      function readNextStat() {
        if (index >= reportFiles.length) {
          reports.sort((a, b) => new Date(b.modifiedAt) - new Date(a.modifiedAt));
          return res.status(200).json({
            success: true,
            data: reports,
          });
        }

        const entry = reportFiles[index];
        index += 1;
        const fullPath = path.join(REPORTS_DIR, entry);

        fs.stat(fullPath, (statError, stats) => {
          if (!statError && stats.isFile()) {
            const lower = entry.toLowerCase();
            let reportType = "general";
            if (lower.includes("attendance")) reportType = "attendance";
            else if (lower.includes("membership")) reportType = "membership";
            else if (lower.includes("member")) reportType = "member";
            else if (lower.includes("payment")) reportType = "payment";

            reports.push({
              filename: entry,
              type: reportType,
              format: entry.endsWith(".csv") ? "csv" : "txt",
              size: stats.size,
              modifiedAt: stats.mtime,
            });
          }
          readNextStat();
        });
      }

      readNextStat();
    });
  });
}

/**
 * GET /api/reports/:filename (Admin)
 * Verify file access with fs.access() and read file contents with fs.readFile().
 */
function viewReport(req, res) {
  let safeTarget;
  try {
    safeTarget = resolveSafeReportPath(req.params.filename);
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }

  fs.access(safeTarget.fullPath, fs.constants.R_OK, (accessError) => {
    if (accessError) {
      return res.status(404).json({
        success: false,
        message: "Report file not found.",
      });
    }

    fs.readFile(safeTarget.fullPath, "utf8", (readError, content) => {
      if (readError) {
        return res.status(500).json({
          success: false,
          message: "Unable to read report file.",
        });
      }

      fs.stat(safeTarget.fullPath, (statError, stats) => {
        if (statError) {
          return res.status(500).json({
            success: false,
            message: "Unable to read report metadata.",
          });
        }

        return res.status(200).json({
          success: true,
          data: {
            filename: safeTarget.filename,
            size: stats.size,
            modifiedAt: stats.mtime,
            content,
          },
        });
      });
    });
  });
}

/**
 * GET /api/reports/:filename/download (Admin)
 * Verify file access with fs.access() and download using Express response.download().
 */
function downloadReport(req, res) {
  let safeTarget;
  try {
    safeTarget = resolveSafeReportPath(req.params.filename);
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }

  fs.access(safeTarget.fullPath, fs.constants.R_OK, (accessError) => {
    if (accessError) {
      return res.status(404).json({
        success: false,
        message: "Report file not found.",
      });
    }

    return res.download(safeTarget.fullPath, safeTarget.filename);
  });
}

/**
 * PUT /api/reports/:filename (Admin)
 * Rename a report file safely using fs.access() and fs.rename().
 */
function renameReport(req, res) {
  const { newFilename } = req.body;

  let currentTarget;
  let nextTarget;
  try {
    currentTarget = resolveSafeReportPath(req.params.filename);
    nextTarget = resolveSafeReportPath(newFilename);
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }

  if (currentTarget.filename === nextTarget.filename) {
    return res.status(400).json({
      success: false,
      message: "New filename must be different from the current filename.",
    });
  }

  fs.access(currentTarget.fullPath, fs.constants.F_OK, (sourceMissingError) => {
    if (sourceMissingError) {
      return res.status(404).json({
        success: false,
        message: "Source report file not found.",
      });
    }

    fs.access(nextTarget.fullPath, fs.constants.F_OK, (destCheckError) => {
      if (!destCheckError) {
        return res.status(409).json({
          success: false,
          message: "A report with the target filename already exists.",
        });
      }

      fs.rename(currentTarget.fullPath, nextTarget.fullPath, (renameError) => {
        if (renameError) {
          return res.status(500).json({
            success: false,
            message: "Unable to rename report.",
          });
        }

        fs.stat(nextTarget.fullPath, (statError, stats) => {
          if (statError) {
            return res.status(500).json({
              success: false,
              message: "Report renamed, but unable to read file details.",
            });
          }

          return res.status(200).json({
            success: true,
            message: "Report renamed successfully.",
            data: {
              filename: nextTarget.filename,
              size: stats.size,
              modifiedAt: stats.mtime,
            },
          });
        });
      });
    });
  });
}

/**
 * DELETE /api/reports/:filename (Admin)
 * Delete a report file using fs.access() and fs.rm().
 */
function deleteReport(req, res) {
  let safeTarget;
  try {
    safeTarget = resolveSafeReportPath(req.params.filename);
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }

  fs.access(safeTarget.fullPath, fs.constants.F_OK, (accessError) => {
    if (accessError) {
      return res.status(404).json({
        success: false,
        message: "Report file not found.",
      });
    }

    fs.rm(safeTarget.fullPath, (rmError) => {
      if (rmError) {
        return res.status(500).json({
          success: false,
          message: "Unable to delete report.",
        });
      }

      return res.status(200).json({
        success: true,
        message: "Report deleted successfully.",
      });
    });
  });
}

/**
 * GET /api/logs (Admin)
 * Read application activity logs from logs/activity.log using fs.access() and fs.readFile().
 */
function getActivityLogs(req, res) {
  const maxLines = Math.min(500, Math.max(10, parseInt(req.query.limit, 10) || 100));

  fs.access(LOG_FILE_PATH, fs.constants.R_OK, (accessError) => {
    if (accessError) {
      return res.status(200).json({
        success: true,
        data: [],
      });
    }

    fs.readFile(LOG_FILE_PATH, "utf8", (readError, raw) => {
      if (readError) {
        return res.status(500).json({
          success: false,
          message: "Unable to read activity logs.",
        });
      }

      const lines = raw
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean)
        .reverse()
        .slice(0, maxLines);

      return res.status(200).json({
        success: true,
        data: lines,
      });
    });
  });
}

module.exports = {
  generateReport,
  listReports,
  viewReport,
  downloadReport,
  renameReport,
  deleteReport,
  getActivityLogs,
};
