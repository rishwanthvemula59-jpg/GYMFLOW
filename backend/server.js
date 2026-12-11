require("dotenv").config();

const fs = require("fs");
const path = require("path");
const express = require("express");

const { connectMongoDB } = require("./config/mongodb");
const { initSqlite } = require("./config/sqlite");
const { loadStartupConfig } = require("./config/appConfig");
const { activityLogger } = require("./middleware/logger");
const authenticateToken = require("./middleware/authenticateToken");
const authorizeRole = require("./middleware/authorizeRole");
const { getActivityLogs } = require("./controllers/reportController");
const { getKolkataDateString, getKolkataTimestampString } = require("./utils/calculateExpiry");

const authRoutes = require("./routes/authRoutes");
const memberRoutes = require("./routes/memberRoutes");
const planRoutes = require("./routes/planRoutes");
const membershipRoutes = require("./routes/membershipRoutes");
const attendanceRoutes = require("./routes/attendanceRoutes");
const paymentRoutes = require("./routes/paymentRoutes");
const dashboardRoutes = require("./routes/dashboardRoutes");
const reportRoutes = require("./routes/reportRoutes");

const app = express();
const PORT = process.env.PORT || 3000;

// Load simple startup configuration synchronously
const appConfig = loadStartupConfig();

// Core middleware
app.use(express.json());
app.use(activityLogger);

// Ensure SQLite and MongoDB are connected before any route runs on Vercel serverless
let dbInitialized = false;
async function ensureDatabases() {
  if (dbInitialized) return;
  if (!process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET is missing in environment variables");
  }
  await initSqlite();
  await connectMongoDB();
  dbInitialized = true;
}

if (process.env.VERCEL) {
  app.use(async (req, res, next) => {
    try {
      await ensureDatabases();
      next();
    } catch (error) {
      res.status(500).json({ success: false, message: error.message });
    }
  });
}

// Module 1 — Express basics, JSON responses, date endpoint, and sendFile()
app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "GymFlow Express backend is running.",
    data: {
      application: appConfig.gymName,
      timezone: appConfig.timezone,
      status: "healthy",
      uptimeSeconds: Math.floor(process.uptime()),
    },
  });
});

app.get("/api/date", (req, res) => {
  const now = new Date();
  res.status(200).json({
    success: true,
    data: {
      date: getKolkataDateString(now),
      timestamp: getKolkataTimestampString(now),
      timezone: "Asia/Kolkata",
      iso: now.toISOString(),
    },
  });
});

app.get("/server-info", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "server-info.html"));
});

// API Routes
app.use("/api/auth", authRoutes);
app.use("/api/members", memberRoutes);
app.use("/api/plans", planRoutes);
app.use("/api/memberships", membershipRoutes);
app.use("/api/attendance", attendanceRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/reports", reportRoutes);

app.get("/api/logs", authenticateToken, authorizeRole("admin"), getActivityLogs);

// Handle unknown API routes before frontend fallback
app.use("/api", (req, res) => {
  res.status(404).json({
    success: false,
    message: "API endpoint not found.",
  });
});

// Serve built React frontend if available (for single-server integrated deployment)
const frontendDistDir = path.join(__dirname, "..", "frontend", "dist");
const frontendIndexPath = path.join(frontendDistDir, "index.html");

if (fs.existsSync(frontendIndexPath)) {
  app.use(express.static(frontendDistDir));
  app.get("*", (req, res) => {
    res.sendFile(frontendIndexPath);
  });
} else {
  app.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, "public", "server-info.html"));
  });
}

if (!process.env.VERCEL) {
  ensureDatabases()
    .then(() => {
      app.listen(PORT, () => {
        console.log(`GymFlow server running on http://localhost:${PORT}`);
      });
    })
    .catch((error) => {
      console.error("Failed to start GymFlow server:", error.message);
      process.exit(1);
    });
}

module.exports = app;
