const mongoose = require("mongoose");

/**
 * Connect to MongoDB using Mongoose and the MONGODB_URL environment variable.
 * Fails fast with a clear error message if the connection string is missing.
 */
async function connectMongoDB() {
  const mongoUrl = process.env.MONGODB_URL;

  if (!mongoUrl || mongoUrl.includes("<username>")) {
    throw new Error(
      "MONGODB_URL is not configured. Copy backend/.env.example to backend/.env and set a valid MongoDB connection string."
    );
  }

  await mongoose.connect(mongoUrl);
  console.log("Connected to MongoDB via Mongoose");
}

module.exports = { connectMongoDB };
