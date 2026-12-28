const path = require("path");
const fs = require("fs");

const DB_DIR = process.env.VERCEL
  ? path.join("/tmp", "gymflow-db")
  : path.join(__dirname, "..", "database");
const DB_PATH = path.join(DB_DIR, "gym.db");

const DEFAULT_PLANS = [
  {
    plan_id: 1,
    plan_name: "Monthly",
    duration_days: 30,
    price: 1000,
    description: "Standard 30-day full gym access membership.",
    is_active: 1,
  },
  {
    plan_id: 2,
    plan_name: "Quarterly",
    duration_days: 90,
    price: 2500,
    description: "90-day gym membership with savings over monthly billing.",
    is_active: 1,
  },
  {
    plan_id: 3,
    plan_name: "Half-Yearly",
    duration_days: 180,
    price: 4500,
    description: "180-day mid-year fitness plan for consistent members.",
    is_active: 1,
  },
  {
    plan_id: 4,
    plan_name: "Annual",
    duration_days: 365,
    price: 8000,
    description: "365-day full-year gym membership at the best value.",
    is_active: 1,
  },
];

let dbInstance = null;

/**
 * Fallback plan store used only if sqlite3 native binary cannot load on serverless.
 */
function createFallbackPlanDb() {
  const plans = DEFAULT_PLANS.map((p) => ({ ...p }));
  let nextId = 5;

  function matchesWhere(plan, sql, params) {
    let idx = 0;
    if (sql.includes("plan_name LIKE ?")) {
      const term = String(params[idx++] || "").replace(/%/g, "").toLowerCase();
      idx++; // skip second LIKE param
      if (
        !plan.plan_name.toLowerCase().includes(term) &&
        !(plan.description || "").toLowerCase().includes(term)
      ) {
        return false;
      }
    }
    if (sql.includes("is_active = ?")) {
      const activeVal = Number(params[idx++]);
      if (plan.is_active !== activeVal) return false;
    }
    if (sql.includes("price >= ?")) {
      const minVal = Number(params[idx++]);
      if (plan.price < minVal) return false;
    }
    if (sql.includes("price <= ?")) {
      const maxVal = Number(params[idx++]);
      if (plan.price > maxVal) return false;
    }
    return true;
  }

  return {
    async all(sql, params = []) {
      let rows = plans.filter((p) => matchesWhere(p, sql, params));
      if (sql.includes("ORDER BY price DESC")) rows.sort((a, b) => b.price - a.price);
      else if (sql.includes("ORDER BY price ASC")) rows.sort((a, b) => a.price - b.price);
      else if (sql.includes("ORDER BY duration_days ASC")) rows.sort((a, b) => a.duration_days - b.duration_days);
      else rows.sort((a, b) => a.plan_id - b.plan_id);

      if (sql.includes("LIMIT ? OFFSET ?")) {
        const limit = Number(params[params.length - 2]) || 10;
        const offset = Number(params[params.length - 1]) || 0;
        rows = rows.slice(offset, offset + limit);
      }
      return rows;
    },
    async get(sql, params = []) {
      if (sql.includes("COUNT(*) AS total")) {
        return { total: plans.filter((p) => matchesWhere(p, sql, params)).length };
      }
      if (sql.includes("WHERE plan_id = ? AND is_active = 1")) {
        return plans.find((p) => p.plan_id === Number(params[0]) && p.is_active === 1);
      }
      if (sql.includes("WHERE plan_id = ?")) {
        return plans.find((p) => p.plan_id === Number(params[0]));
      }
      return plans[0];
    },
    async run(sql, params = []) {
      if (sql.startsWith("INSERT INTO plans")) {
        const newPlan = {
          plan_id: nextId++,
          plan_name: params[0],
          duration_days: Number(params[1]),
          price: Number(params[2]),
          description: params[3] || "",
          is_active: 1,
        };
        plans.push(newPlan);
        return { lastID: newPlan.plan_id };
      }
      if (sql.startsWith("UPDATE plans SET is_active = 0")) {
        const target = plans.find((p) => p.plan_id === Number(params[0]));
        if (target) target.is_active = 0;
        return { changes: target ? 1 : 0 };
      }
      if (sql.startsWith("UPDATE plans SET")) {
        const target = plans.find((p) => p.plan_id === Number(params[5]));
        if (target) {
          target.plan_name = params[0];
          target.duration_days = Number(params[1]);
          target.price = Number(params[2]);
          target.description = params[3];
          target.is_active = Number(params[4]);
        }
        return { changes: target ? 1 : 0 };
      }
      return { changes: 0 };
    },
  };
}

/**
 * Open the SQLite database (gym.db) using sqlite + sqlite3
 * and create/seed the plans table if it does not already exist.
 */
async function initSqlite() {
  if (dbInstance) {
    return dbInstance;
  }

  try {
    if (!fs.existsSync(DB_DIR)) {
      fs.mkdirSync(DB_DIR, { recursive: true });
    }

    const sqlite3 = require("sqlite3");
    const { open } = require("sqlite");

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
      for (const plan of DEFAULT_PLANS) {
        await dbInstance.run(
          "INSERT INTO plans (plan_name, duration_days, price, description, is_active) VALUES (?, ?, ?, ?, 1)",
          [plan.plan_name, plan.duration_days, plan.price, plan.description]
        );
      }
    }

    console.log("Connected to SQLite database:", DB_PATH);
    return dbInstance;
  } catch (error) {
    if (process.env.VERCEL) {
      console.warn("SQLite native driver unavailable on Vercel, using fallback plan store:", error.message);
      dbInstance = createFallbackPlanDb();
      return dbInstance;
    }
    throw error;
  }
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
