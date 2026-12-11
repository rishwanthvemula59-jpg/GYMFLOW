require("dotenv").config();

const bcrypt = require("bcrypt");
const mongoose = require("mongoose");
const { connectMongoDB } = require("../config/mongodb");
const User = require("../models/User");

async function seedAdmin() {
  try {
    const adminEmail = process.env.ADMIN_EMAIL;
    const adminPassword = process.env.ADMIN_PASSWORD;

    if (!adminEmail || !adminPassword) {
      throw new Error("Please set ADMIN_EMAIL and ADMIN_PASSWORD in backend/.env");
    }

    await connectMongoDB();

    const normalizedEmail = adminEmail.trim().toLowerCase();
    const existingAdmin = await User.findOne({ email: normalizedEmail });

    if (existingAdmin) {
      console.log(`Admin account already exists for ${normalizedEmail}. Skipping creation.`);
      return;
    }

    const hashedPassword = await bcrypt.hash(adminPassword, 10);

    const admin = await User.create({
      name: "GymFlow Administrator",
      email: normalizedEmail,
      mobile: "9000000000",
      password: hashedPassword,
      role: "admin",
      isActive: true,
    });

    console.log("Initial admin account created:", admin.email);
  } catch (error) {
    console.error("Failed to seed admin:", error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

seedAdmin();
