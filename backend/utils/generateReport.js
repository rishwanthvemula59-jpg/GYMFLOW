const path = require("path");
const { getKolkataDateString, evaluateMembership } = require("./calculateExpiry");

const REPORTS_DIR = process.env.VERCEL
  ? path.resolve("/tmp", "gymflow-reports")
  : path.resolve(__dirname, "..", "reports");
const VALID_FILENAME_REGEX = /^[a-zA-Z0-9_-]+\.(txt|csv)$/;

/**
 * Validate a report filename and resolve its path safely inside backend/reports/.
 * Prevents path traversal and access to sensitive files like .env or databases.
 */
function resolveSafeReportPath(filename) {
  if (!filename || typeof filename !== "string") {
    throw new Error("Report filename is required");
  }
  const trimmed = filename.trim();
  if (!VALID_FILENAME_REGEX.test(trimmed)) {
    throw new Error(
      "Invalid filename. Use only letters, numbers, hyphens, underscores, and .txt or .csv extension."
    );
  }
  const resolved = path.resolve(REPORTS_DIR, trimmed);
  if (!resolved.startsWith(REPORTS_DIR + path.sep)) {
    throw new Error("Invalid report path");
  }
  return { filename: trimmed, fullPath: resolved };
}

function escapeCsv(value) {
  const str = String(value === null || value === undefined ? "" : value);
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function formatDisplayDate(date) {
  if (!date) return "-";
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return "-";
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(d);
}

function formatDisplayTime(date) {
  if (!date) return "-";
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return "-";
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(d);
}

/**
 * Format report contents as plain text (.txt) or CSV (.csv) for the requested report type.
 */
function buildReportContent({ type, format, dateStr, members, memberships, attendance, payments }) {
  const reportDate = dateStr || getKolkataDateString();

  if (type === "attendance") {
    const totalMembers = members.length;
    const checkedInCount = attendance.length;
    const notCheckedInCount = Math.max(0, totalMembers - checkedInCount);

    if (format === "csv") {
      const rows = ["Date,Member Name,Mobile,Check-In Time"];
      for (const item of attendance) {
        rows.push(
          [
            escapeCsv(item.attendanceDate),
            escapeCsv(item.memberId?.name || "Unknown"),
            escapeCsv(item.memberId?.mobile || "-"),
            escapeCsv(formatDisplayTime(item.checkInTime)),
          ].join(",")
        );
      }
      return rows.join("\n") + "\n";
    }

    const lines = [
      "GYMFLOW - DAILY ATTENDANCE REPORT",
      "",
      `Date: ${reportDate}`,
      "",
      `Total Active Members: ${totalMembers}`,
      `Members Checked In: ${checkedInCount}`,
      `Members Not Checked In: ${notCheckedInCount}`,
      "",
      "--------------------------------------------------",
      `${"Member Name".padEnd(24)} ${"Mobile".padEnd(14)} Check-In Time`,
      "--------------------------------------------------",
    ];
    if (attendance.length === 0) {
      lines.push("No attendance records found for this date.");
    } else {
      for (const item of attendance) {
        const name = (item.memberId?.name || "Unknown").slice(0, 22).padEnd(24);
        const mobile = (item.memberId?.mobile || "-").padEnd(14);
        lines.push(`${name} ${mobile} ${formatDisplayTime(item.checkInTime)}`);
      }
    }
    lines.push("--------------------------------------------------");
    return lines.join("\n") + "\n";
  }

  if (type === "member") {
    const activeCount = members.filter((m) => m.isActive).length;
    const inactiveCount = members.length - activeCount;

    if (format === "csv") {
      const rows = ["Member ID,Name,Email,Mobile,Status,Joined Date"];
      for (const m of members) {
        rows.push(
          [
            escapeCsv(m._id),
            escapeCsv(m.name),
            escapeCsv(m.email),
            escapeCsv(m.mobile),
            escapeCsv(m.isActive ? "Active" : "Inactive"),
            escapeCsv(formatDisplayDate(m.createdAt)),
          ].join(",")
        );
      }
      return rows.join("\n") + "\n";
    }

    const lines = [
      "GYMFLOW - MEMBER REPORT",
      "",
      `Generated On: ${reportDate}`,
      `Total Registered Members: ${members.length}`,
      `Active Accounts: ${activeCount}`,
      `Inactive Accounts: ${inactiveCount}`,
      "",
      "--------------------------------------------------------------------------",
      `${"Name".padEnd(22)} ${"Mobile".padEnd(13)} ${"Status".padEnd(10)} Email`,
      "--------------------------------------------------------------------------",
    ];
    for (const m of members) {
      lines.push(
        `${m.name.slice(0, 20).padEnd(22)} ${m.mobile.padEnd(13)} ${(m.isActive ? "Active" : "Inactive").padEnd(10)} ${m.email}`
      );
    }
    lines.push("--------------------------------------------------------------------------");
    return lines.join("\n") + "\n";
  }

  if (type === "payment") {
    let totalCollected = 0;
    let totalPending = 0;
    for (const p of payments) {
      const paid =
        typeof p.paidAmount === "number"
          ? Math.max(0, Math.min(p.amount, p.paidAmount))
          : p.status === "Paid"
          ? p.amount
          : 0;
      totalCollected += paid;
      totalPending += Math.max(0, p.amount - paid);
    }

    if (format === "csv") {
      const rows = [
        "Payment ID,Member Name,Plan,Total Amount,Paid Amount,Pending Amount,Method,Status,Payment Date,Reference",
      ];
      for (const p of payments) {
        const paid =
          typeof p.paidAmount === "number"
            ? Math.max(0, Math.min(p.amount, p.paidAmount))
            : p.status === "Paid"
            ? p.amount
            : 0;
        const pending = Math.max(0, p.amount - paid);
        rows.push(
          [
            escapeCsv(p._id),
            escapeCsv(p.memberId?.name || "Unknown"),
            escapeCsv(p.membershipId?.planName || "-"),
            escapeCsv(p.amount),
            escapeCsv(paid),
            escapeCsv(pending),
            escapeCsv(p.paymentMethod || "-"),
            escapeCsv(p.status),
            escapeCsv(p.paymentDate ? formatDisplayDate(p.paymentDate) : "-"),
            escapeCsv(p.referenceNumber || "-"),
          ].join(",")
        );
      }
      return rows.join("\n") + "\n";
    }

    const lines = [
      "GYMFLOW - PAYMENT REPORT",
      "",
      `Generated On: ${reportDate}`,
      `Total Payment Records: ${payments.length}`,
      `Total Collected: INR ${totalCollected}`,
      `Total Pending: INR ${totalPending}`,
      "",
      "----------------------------------------------------------------------------------------",
      `${"Member".padEnd(18)} ${"Plan".padEnd(13)} ${"Total".padEnd(9)} ${"Paid".padEnd(9)} ${"Pending".padEnd(9)} ${"Method".padEnd(8)} Status`,
      "----------------------------------------------------------------------------------------",
    ];
    for (const p of payments) {
      const paid =
        typeof p.paidAmount === "number"
          ? Math.max(0, Math.min(p.amount, p.paidAmount))
          : p.status === "Paid"
          ? p.amount
          : 0;
      const pending = Math.max(0, p.amount - paid);
      const memberName = (p.memberId?.name || "Unknown").slice(0, 16).padEnd(18);
      const planName = (p.membershipId?.planName || "-").slice(0, 11).padEnd(13);
      const totalStr = `INR ${p.amount}`.padEnd(9);
      const paidStr = `INR ${paid}`.padEnd(9);
      const pendingStr = `INR ${pending}`.padEnd(9);
      const method = (p.paymentMethod || "-").padEnd(8);
      lines.push(`${memberName} ${planName} ${totalStr} ${paidStr} ${pendingStr} ${method} ${p.status}`);
    }
    lines.push("----------------------------------------------------------------------------------------");
    return lines.join("\n") + "\n";
  }

  // membership report
  if (format === "csv") {
    const rows = [
      "Membership ID,Member Name,Plan,Total Price,Paid Amount,Pending Amount,Start Date,Expiry Date,Payment Status,Validity Status",
    ];
    for (const ms of memberships) {
      const evalResult = evaluateMembership(ms, ms.memberId?.isActive !== false);
      const paid =
        typeof ms.paidAmount === "number"
          ? Math.max(0, Math.min(ms.price, ms.paidAmount))
          : ms.paymentStatus === "Paid"
          ? ms.price
          : 0;
      const pending = Math.max(0, ms.price - paid);
      rows.push(
        [
          escapeCsv(ms._id),
          escapeCsv(ms.memberId?.name || "Unknown"),
          escapeCsv(ms.planName),
          escapeCsv(ms.price),
          escapeCsv(paid),
          escapeCsv(pending),
          escapeCsv(formatDisplayDate(ms.startDate)),
          escapeCsv(formatDisplayDate(ms.expiryDate)),
          escapeCsv(ms.paymentStatus),
          escapeCsv(evalResult.status),
        ].join(",")
      );
    }
    return rows.join("\n") + "\n";
  }

  const lines = [
    "GYMFLOW - MEMBERSHIP REPORT",
    "",
    `Generated On: ${reportDate}`,
    `Total Membership Records: ${memberships.length}`,
    "",
    "------------------------------------------------------------------------------------",
    `${"Member".padEnd(20)} ${"Plan".padEnd(13)} ${"Start".padEnd(12)} ${"Expiry".padEnd(12)} Status`,
    "------------------------------------------------------------------------------------",
  ];
  for (const ms of memberships) {
    const evalResult = evaluateMembership(ms, ms.memberId?.isActive !== false);
    const memberName = (ms.memberId?.name || "Unknown").slice(0, 18).padEnd(20);
    const planName = ms.planName.slice(0, 11).padEnd(13);
    const startStr = formatDisplayDate(ms.startDate).padEnd(12);
    const expiryStr = formatDisplayDate(ms.expiryDate).padEnd(12);
    lines.push(`${memberName} ${planName} ${startStr} ${expiryStr} ${evalResult.status}`);
  }
  lines.push("------------------------------------------------------------------------------------");
  return lines.join("\n") + "\n";
}

module.exports = {
  REPORTS_DIR,
  resolveSafeReportPath,
  buildReportContent,
};
