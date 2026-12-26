import "dotenv/config";
import { app } from "./app.js";
import { connectMongoDB, disconnectMongoDB } from "./config/mongodb.js";
import { ensureMongoIndexes } from "./config/mongo-store.js";
import { bootstrapAdmin } from "./services/admin-bootstrap.js";

const PORT = Number(process.env.PORT) || 5000;
const HOST = "0.0.0.0";

try {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    throw new Error("JWT_SECRET must be configured with at least 32 characters.");
  }
  await connectMongoDB();
  await ensureMongoIndexes();
  console.log("✅ MongoDB connection established.");

  if (process.env.BOOTSTRAP_ADMIN_SYNC?.trim().toLowerCase() === "true") {
    console.log("BOOTSTRAP_ADMIN_SYNC is enabled; synchronizing the bootstrap administrator.");
    await bootstrapAdmin({ syncExisting: true });
  }

  const server = app.listen(PORT, HOST, () => {
    console.log(`Server listening on http://${HOST}:${PORT}`);
  });

  async function shutdown(signal) {
    console.log(`${signal} received. Closing API server...`);
    server.close(async () => {
      await disconnectMongoDB();
      process.exit(0);
    });
  }

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
} catch (error) {
  console.error("❌ Backend startup failed:", error.message);
  await disconnectMongoDB();
  process.exit(1);
}
