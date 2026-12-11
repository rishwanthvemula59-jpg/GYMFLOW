require("dotenv").config();

const { initSqlite } = require("../config/sqlite");

const DEFAULT_PLANS = [
  {
    plan_name: "Monthly",
    duration_days: 30,
    price: 1000,
    description: "Standard 30-day full gym access membership.",
  },
  {
    plan_name: "Quarterly",
    duration_days: 90,
    price: 2500,
    description: "90-day gym membership with savings over monthly billing.",
  },
  {
    plan_name: "Half-Yearly",
    duration_days: 180,
    price: 4500,
    description: "180-day mid-year fitness plan for consistent members.",
  },
  {
    plan_name: "Annual",
    duration_days: 365,
    price: 8000,
    description: "365-day full-year gym membership at the best value.",
  },
];

async function seedPlans() {
  let db;
  try {
    db = await initSqlite();

    for (const plan of DEFAULT_PLANS) {
      const existing = await db.get("SELECT plan_id FROM plans WHERE plan_name = ?", [
        plan.plan_name,
      ]);
      if (!existing) {
        await db.run(
          "INSERT INTO plans (plan_name, duration_days, price, description, is_active) VALUES (?, ?, ?, ?, 1)",
          [plan.plan_name, plan.duration_days, plan.price, plan.description]
        );
        console.log(`Seeded plan: ${plan.plan_name}`);
      } else {
        console.log(`Plan already exists: ${plan.plan_name}`);
      }
    }

    console.log("SQLite plan seeding completed.");
  } catch (error) {
    console.error("Failed to seed plans:", error.message);
    process.exitCode = 1;
  } finally {
    if (db) {
      await db.close();
    }
  }
}

seedPlans();
