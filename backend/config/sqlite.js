const path = require("path");
const fs = require("fs");
const sqlite3 = require("sqlite3");
const { open } = require("sqlite");

const DB_DIR = process.env.VERCEL
  ? path.join("/tmp", "gymflow-db")
  : path.join(__dirname, "..", "database");
const DB_PATH = path.join(DB_DIR, "gym.db");

let dbInstance = null;

/**
 * Open the SQLite database (gym.db) using sqlite + sqlite3
 * and create the plans table if it does not already exist.
 */
async function initSqlite() {
  if (dbInstance) {
    return dbInstance;
  }

  // Ensure database folder exists once during startup
  if (!fs.existsSync(DB_DIR)) {
    fs.mkdirSync(DB_DIR, { recursive: true });
  }

  dbInstance = await open({
    filename: DB_PATH,
    driver: sqlite3.Database,
  });

  await dbInstance.exec(`
    CREATE TABLE IF NOT EXISTS plans (
      plan_id INTEGER PRIMARY KEY AUTOINCREMENT,
      plan_name TEXT NOT NULL,
      duration_days INTEGER NOT NULL,
      price INTEGER NOT NULL,
      description TEXT,
      is_active INTEGER DEFAULT 1
    );
  `);

  const countRow = await dbInstance.get("SELECT COUNT(*) AS count FROM plans");
  if (countRow && countRow.count === 0) {
    const defaultPlans = [
      ["Monthly", 30, 1000, "Standard 30-day full gym access membership."],
      ["Quarterly", 90, 2500, "90-day gym membership with savings over monthly billing."],
      ["Half-Yearly", 180, 4500, "180-day mid-year fitness plan for consistent members."],
      ["Annual", 365, 8000, "365-day full-year gym membership at the best value."],
    ];
    for (const [name, days, price, desc] of defaultPlans) {
      await dbInstance.run(
        "INSERT INTO plans (plan_name, duration_days, price, description, is_active) VALUES (?, ?, ?, ?, 1)",
        [name, days, price, desc]
      );
    }
  }

  console.log("Connected to SQLite database:", DB_PATH);
  return dbInstance;
}

/**
 * Return the active SQLite database handle.
 */
async function getSqliteDb() {
  if (!dbInstance) {
    return initSqlite();
  }
  return dbInstance;
}

module.exports = {
  initSqlite,
  getSqliteDb,
  DB_PATH,
};
