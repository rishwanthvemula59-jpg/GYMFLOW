const fs = require("fs");
const path = require("path");

const CONFIG_PATH = process.env.VERCEL
  ? path.join("/tmp", "gym-config.json")
  : path.join(__dirname, "gym-config.json");

const DEFAULT_CONFIG = {
  gymName: "GymFlow Fitness Center",
  timezone: "Asia/Kolkata",
  currency: "INR",
  currencySymbol: "₹",
  checkInPath: "/check-in",
  maxReportRetention: 50,
};

/**
 * Initialize and read startup configuration synchronously.
 * Demonstrates fs.writeFileSync() and fs.readFileSync() for small startup files.
 */
function loadStartupConfig() {
  try {
    if (!fs.existsSync(CONFIG_PATH)) {
      fs.writeFileSync(CONFIG_PATH, JSON.stringify(DEFAULT_CONFIG, null, 2), "utf8");
    }
    const raw = fs.readFileSync(CONFIG_PATH, "utf8");
    return JSON.parse(raw);
  } catch (error) {
    console.warn("Could not load gym-config.json, using defaults:", error.message);
    return DEFAULT_CONFIG;
  }
}

module.exports = {
  loadStartupConfig,
  CONFIG_PATH,
};

