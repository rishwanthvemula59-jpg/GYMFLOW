require("dotenv").config();

const { MongoClient } = require("mongodb");

/**
 * Syllabus Module 7 Demonstration Script:
 * Connects directly to MongoDB using native MongoClient, reads a sample collection,
 * and closes the connection cleanly.
 */
async function testMongoConnection() {
  const mongoUrl = process.env.MONGODB_URL;

  if (!mongoUrl || mongoUrl.includes("<username>")) {
    console.error("Error: MONGODB_URL is not configured in backend/.env");
    process.exit(1);
  }

  const client = new MongoClient(mongoUrl);

  try {
    await client.connect();
    console.log("Native MongoClient connected successfully.");

    const db = client.db();
    console.log("Connected database name:", db.databaseName);

    const collections = await db.listCollections().toArray();
    console.log(
      "Existing collections:",
      collections.map((c) => c.name).join(", ") || "(none yet)"
    );

    const usersCollection = db.collection("users");
    const sampleUsers = await usersCollection
      .find({}, { projection: { password: 0 } })
      .limit(5)
      .toArray();

    console.log(`Sample documents from 'users' collection (${sampleUsers.length}):`);
    console.log(JSON.stringify(sampleUsers, null, 2));
  } catch (error) {
    console.error("MongoClient demonstration failed:", error.message);
    process.exitCode = 1;
  } finally {
    await client.close();
    console.log("MongoClient connection closed.");
  }
}

testMongoConnection();
