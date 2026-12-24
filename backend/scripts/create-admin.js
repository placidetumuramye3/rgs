import "dotenv/config";
import bcrypt from "bcryptjs";
import { connectMongoDB, disconnectMongoDB } from "../config/mongodb.js";
import { collection, nextId, writeAudit } from "../config/mongo-store.js";

const name = process.env.BOOTSTRAP_ADMIN_NAME?.trim();
const email = process.env.BOOTSTRAP_ADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.BOOTSTRAP_ADMIN_PASSWORD;

try {
  if (!name || !email || !password || password.length < 12) {
    throw new Error(
      "Set BOOTSTRAP_ADMIN_NAME, BOOTSTRAP_ADMIN_EMAIL and a BOOTSTRAP_ADMIN_PASSWORD of at least 12 characters in backend/.env.",
    );
  }

  await connectMongoDB();
  if (await collection("users").findOne({ email }))
    throw new Error("An account with this email already exists. No account was changed.");
  const role = await collection("roles").findOne({ name: "super_admin" });
  if (!role)
    throw new Error(
      "Role 'super_admin' was not found in MongoDB. Import the project role data first.",
    );
  const id = await nextId("users");
  await collection("users").insertOne({
    _id: id,
    id,
    full_name: name,
    email,
    password_hash: await bcrypt.hash(password, 12),
    is_active: true,
    created_at: new Date(),
    updated_at: new Date(),
  });
  await collection("user_roles").insertOne({
    _id: `${id}:${role.id}`,
    user_id: id,
    role_id: role.id,
  });
  await writeAudit({
    userId: id,
    action: "bootstrap_admin_created",
    entityType: "user",
    entityId: id,
    details: { role: "super_admin" },
  });
  console.log(`✅ Super administrator created: ${email}`);
  console.log("Remove the BOOTSTRAP_ADMIN_* values from backend/.env after this one-time setup.");
} catch (error) {
  console.error("❌ Admin creation failed:", error.message);
  process.exitCode = 1;
} finally {
  await disconnectMongoDB();
}
