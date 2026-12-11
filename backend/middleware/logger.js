const fs = require("fs");
const path = require("path");
const { getKolkataTimestampString } = require("../utils/calculateExpiry");

const LOGS_DIR = process.env.VERCEL
  ? path.join("/tmp", "gymflow-logs")
  : path.join(__dirname, "..", "logs");
const LOG_FILE_PATH = path.join(LOGS_DIR, "activity.log");

/**
 * Custom Express logger middleware.
 * Logs HTTP method, path, timestamp, and status code to logs/activity.log
 * using callback-based fs.mkdir() and fs.appendFile().
 */
function activityLogger(req, res, next) {
  res.on("finish", () => {
    const timestamp = getKolkataTimestampString(new Date());
    const cleanPath = req.originalUrl.split("?")[0];
    const logLine = `[${timestamp}] ${req.method} ${cleanPath} ${res.statusCode}\n`;

    fs.mkdir(LOGS_DIR, { recursive: true }, (mkdirError) => {
      if (mkdirError) {
        console.error("Activity logger mkdir error:", mkdirError.message);
        return;
      }

      fs.appendFile(LOG_FILE_PATH, logLine, "utf8", (appendError) => {
        if (appendError) {
          console.error("Activity logger append error:", appendError.message);
        }
      });
    });
  });

  next();
}

module.exports = {
  activityLogger,
  LOGS_DIR,
  LOG_FILE_PATH,
};
