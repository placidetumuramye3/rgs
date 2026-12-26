import "dotenv/config";
import { connectMongoDB, disconnectMongoDB } from "../config/mongodb.js";
import { bootstrapAdmin } from "../services/admin-bootstrap.js";

const syncExisting = process.argv.includes("--sync-existing");

try {
  console.log("Bootstrap configuration:", {
    mongoUriConfigured: Boolean(process.env.MONGODB_URI),
    emailConfigured: Boolean(process.env.BOOTSTRAP_ADMIN_EMAIL?.trim()),
    nameConfigured: Boolean(process.env.BOOTSTRAP_ADMIN_NAME?.trim()),
    passwordConfigured: Boolean(process.env.BOOTSTRAP_ADMIN_PASSWORD),
    syncExisting,
  });

  const connection = await connectMongoDB();
  console.log(`Bootstrap target database: "${connection.name}".`);
  await bootstrapAdmin({ syncExisting });
} catch (error) {
  console.error("❌ Admin creation failed:", error.message);
  process.exitCode = 1;
} finally {
  await disconnectMongoDB();
}
