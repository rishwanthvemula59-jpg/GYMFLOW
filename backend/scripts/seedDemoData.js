require("dotenv").config();

const bcrypt = require("bcrypt");
const mongoose = require("mongoose");
const { connectMongoDB } = require("../config/mongodb");
const { initSqlite } = require("../config/sqlite");
const User = require("../models/User");
const Membership = require("../models/Membership");
const Attendance = require("../models/Attendance");
const Payment = require("../models/Payment");
const {
  getKolkataDateString,
  parseKolkataStartOfDay,
  calculateExpiry,
} = require("../utils/calculateExpiry");
const { addDaysToDateString } = require("../utils/calculateStreak");

const DEMO_MEMBERS = [
  { name: "Aarav Sharma", email: "aarav.demo@gymflow.local", mobile: "9811000001", isActive: true },
  { name: "Priya Nair", email: "priya.demo@gymflow.local", mobile: "9811000002", isActive: true },
  { name: "Rohan Verma", email: "rohan.demo@gymflow.local", mobile: "9811000003", isActive: true },
  { name: "Sneha Kulkarni", email: "sneha.demo@gymflow.local", mobile: "9811000004", isActive: true },
  { name: "Vikram Patel", email: "vikram.demo@gymflow.local", mobile: "9811000005", isActive: true },
  { name: "Ananya Iyer", email: "ananya.demo@gymflow.local", mobile: "9811000006", isActive: true },
  { name: "Karthik Reddy", email: "karthik.demo@gymflow.local", mobile: "9811000007", isActive: true },
  { name: "Meera Joshi", email: "meera.demo@gymflow.local", mobile: "9811000008", isActive: true },
  { name: "Siddharth Rao", email: "siddharth.demo@gymflow.local", mobile: "9811000009", isActive: true },
  { name: "Neha Gupta", email: "neha.demo@gymflow.local", mobile: "9811000010", isActive: true },
  { name: "Arjun Menon", email: "arjun.demo@gymflow.local", mobile: "9811000011", isActive: true },
  { name: "Divya Deshmukh", email: "divya.demo@gymflow.local", mobile: "9811000012", isActive: false },
];

const DEFAULT_PLANS = [
  { plan_name: "Monthly", duration_days: 30, price: 1000, description: "Standard 30-day gym plan." },
  { plan_name: "Quarterly", duration_days: 90, price: 2500, description: "90-day gym plan." },
  { plan_name: "Half-Yearly", duration_days: 180, price: 4500, description: "180-day gym plan." },
  { plan_name: "Annual", duration_days: 365, price: 8000, description: "365-day gym plan." },
];

async function ensurePlans(db) {
  for (const plan of DEFAULT_PLANS) {
    const existing = await db.get("SELECT * FROM plans WHERE plan_name = ?", [plan.plan_name]);
    if (!existing) {
      await db.run(
        "INSERT INTO plans (plan_name, duration_days, price, description, is_active) VALUES (?, ?, ?, ?, 1)",
        [plan.plan_name, plan.duration_days, plan.price, plan.description]
      );
    }
  }
  return db.all("SELECT * FROM plans WHERE is_active = 1 ORDER BY plan_id ASC");
}

async function seedDemoData() {
  let sqliteDb;
  try {
    await connectMongoDB();
    sqliteDb = await initSqlite();

    const plans = await ensurePlans(sqliteDb);
    const todayStr = getKolkataDateString(new Date());
    const demoPasswordHash = await bcrypt.hash("DemoMember123!", 10);

    // Ensure admin exists if env vars are provided
    if (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD) {
      const adminEmail = process.env.ADMIN_EMAIL.trim().toLowerCase();
      const existingAdmin = await User.findOne({ email: adminEmail });
      if (!existingAdmin) {
        const adminHash = await bcrypt.hash(process.env.ADMIN_PASSWORD, 10);
        await User.create({
          name: "GymFlow Administrator",
          email: adminEmail,
          mobile: "9000000000",
          password: adminHash,
          role: "admin",
          isActive: true,
        });
        console.log("Created admin user:", adminEmail);
      }
    }

    const createdMembers = [];
    for (const item of DEMO_MEMBERS) {
      let user = await User.findOne({ email: item.email });
      if (!user) {
        user = await User.create({
          name: item.name,
          email: item.email,
          mobile: item.mobile,
          password: demoPasswordHash,
          role: "member",
          isActive: item.isActive,
        });
        console.log("Created demo member:", item.name);
      }
      createdMembers.push(user);
    }

    // Scenarios across the 12 members using relative dates
    const scenarios = [
      // 0: Aarav - Active Annual with today's attendance & 10-day streak
      { index: 0, planIdx: 3, startOffsetDays: -25, status: "Paid", method: "UPI" },
      // 1: Priya - Active Quarterly, checked in today
      { index: 1, planIdx: 1, startOffsetDays: -20, status: "Paid", method: "Card" },
      // 2: Rohan - Active Monthly, expiring in 3 days (for expiring widget)
      { index: 2, planIdx: 0, startOffsetDays: -27, status: "Paid", method: "Cash" },
      // 3: Sneha - Active Half-Yearly
      { index: 3, planIdx: 2, startOffsetDays: -40, status: "Paid", method: "UPI" },
      // 4: Vikram - Expired Monthly (started 45 days ago)
      { index: 4, planIdx: 0, startOffsetDays: -45, status: "Paid", method: "Cash" },
      // 5: Ananya - Expired Monthly (started 35 days ago)
      { index: 5, planIdx: 0, startOffsetDays: -35, status: "Paid", method: "UPI" },
      // 6: Karthik - Pending payment
      { index: 6, planIdx: 1, startOffsetDays: 0, status: "Pending", method: null },
      // 7: Meera - Partial (half) payment
      { index: 7, planIdx: 0, startOffsetDays: 0, status: "Partial", method: "Cash", paidRatio: 0.5 },
      // 8: Siddharth - Active Monthly
      { index: 8, planIdx: 0, startOffsetDays: -10, status: "Paid", method: "Card" },
      // 9: Neha - Active Quarterly
      { index: 9, planIdx: 1, startOffsetDays: -15, status: "Paid", method: "UPI" },
      // 10: Arjun - Active Monthly, no check-in today (ready for live check-in demo)
      { index: 10, planIdx: 0, startOffsetDays: -5, status: "Paid", method: "Cash" },
      // 11: Divya - Inactive account with old expired membership
      { index: 11, planIdx: 0, startOffsetDays: -60, status: "Paid", method: "Cash" },
    ];

    for (const sc of scenarios) {
      const member = createdMembers[sc.index];
      const existingMembershipCount = await Membership.countDocuments({ memberId: member._id });
      if (existingMembershipCount > 0) {
        continue;
      }

      const plan = plans[sc.planIdx] || plans[0];
      const startDateStr = addDaysToDateString(todayStr, sc.startOffsetDays);
      const startDate = parseKolkataStartOfDay(startDateStr);
      const expiryDate = calculateExpiry(startDate, plan.duration_days);

      const paidAmount =
        sc.status === "Paid"
          ? plan.price
          : sc.status === "Partial"
          ? Math.round(plan.price * (sc.paidRatio || 0.5))
          : 0;

      const membership = await Membership.create({
        memberId: member._id,
        planId: plan.plan_id,
        planName: plan.plan_name,
        durationDays: plan.duration_days,
        price: plan.price,
        paidAmount,
        startDate,
        expiryDate,
        paymentStatus: sc.status,
      });

      await Payment.create({
        memberId: member._id,
        membershipId: membership._id,
        amount: plan.price,
        paidAmount,
        paymentMethod: sc.method,
        status: sc.status,
        paymentDate: paidAmount > 0 ? startDate : null,
        referenceNumber: paidAmount > 0 ? `DEMO-${1000 + sc.index}` : "",
      });
    }

    // Seed attendance across last 30 days
    // Aarav (index 0): 10 consecutive days ending today (strong streak + today checked in)
    for (let offset = 0; offset < 10; offset += 1) {
      const dateStr = addDaysToDateString(todayStr, -offset);
      await Attendance.updateOne(
        { memberId: createdMembers[0]._id, attendanceDate: dateStr },
        {
          $setOnInsert: {
            memberId: createdMembers[0]._id,
            attendanceDate: dateStr,
            checkInTime: new Date(`${dateStr}T07:15:00+05:30`),
          },
        },
        { upsert: true }
      );
    }

    // Priya (1), Sneha (3), Siddharth (8), Neha (9): regular check-ins over last 30 days
    const patternMembers = [
      { idx: 1, daysAgo: [0, 1, 2, 4, 6, 8, 10, 14, 17, 19] },
      { idx: 2, daysAgo: [1, 2, 3, 5, 9, 12, 16, 20, 24] },
      { idx: 3, daysAgo: [0, 2, 3, 5, 7, 11, 13, 15, 21, 25, 28] },
      { idx: 8, daysAgo: [1, 3, 4, 6, 8, 9] },
      { idx: 9, daysAgo: [0, 1, 3, 5, 7, 10, 12, 14] },
      { idx: 10, daysAgo: [1, 2, 4] },
    ];

    for (const pm of patternMembers) {
      const member = createdMembers[pm.idx];
      for (const offset of pm.daysAgo) {
        const dateStr = addDaysToDateString(todayStr, -offset);
        await Attendance.updateOne(
          { memberId: member._id, attendanceDate: dateStr },
          {
            $setOnInsert: {
              memberId: member._id,
              attendanceDate: dateStr,
              checkInTime: new Date(`${dateStr}T08:00:00+05:30`),
            },
          },
          { upsert: true }
        );
      }
    }

    console.log("Demo data seeding complete. All demo members use password: DemoMember123!");
  } catch (error) {
    console.error("Failed to seed demo data:", error.message);
    process.exitCode = 1;
  } finally {
    if (sqliteDb) {
      await sqliteDb.close();
    }
    await mongoose.disconnect();
  }
}

seedDemoData();
