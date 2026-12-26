import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { collection, nextId, writeAudit } from "../config/mongo-store.js";

export async function bootstrapAdmin({ syncExisting = false } = {}) {
  const name = process.env.BOOTSTRAP_ADMIN_NAME?.trim();
  const email = process.env.BOOTSTRAP_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.BOOTSTRAP_ADMIN_PASSWORD;

  if (!name || !email || !password || password.length < 12) {
    throw new Error(
      "Set BOOTSTRAP_ADMIN_NAME, BOOTSTRAP_ADMIN_EMAIL and a BOOTSTRAP_ADMIN_PASSWORD of at least 12 characters.",
    );
  }

  const role = await collection("roles").findOne({ name: "super_admin" });
  if (!role)
    throw new Error(
      "Role 'super_admin' was not found in MongoDB. Import the project role data first.",
    );

  const users = collection("users");
  const existing = await users.findOne({ email });
  const now = new Date();
  let id;

  if (existing) {
    if (!syncExisting) {
      throw new Error(
        "An account with this email already exists. No account was changed. To intentionally update its name and password, run npm run create-admin -- --sync-existing.",
      );
    }

    id = existing.id ?? existing._id;
    await users.updateOne(
      { _id: existing._id },
      {
        $set: {
          full_name: name,
          email,
          password_hash: await bcrypt.hash(password, 12),
          updated_at: now,
        },
      },
    );
  } else {
    id = await nextId("users");
    await users.insertOne({
      _id: id,
      id,
      full_name: name,
      email,
      password_hash: await bcrypt.hash(password, 12),
      is_active: true,
      created_at: now,
      updated_at: now,
    });
  }

  await collection("user_roles").updateOne(
    { user_id: id, role_id: role.id },
    { $setOnInsert: { _id: `${id}:${role.id}`, user_id: id, role_id: role.id } },
    { upsert: true },
  );
  await writeAudit({
    userId: id,
    action: existing ? "bootstrap_admin_synced" : "bootstrap_admin_created",
    entityType: "user",
    entityId: id,
    details: { role: "super_admin" },
  });

  const action = existing ? "synced" : "created";
  console.log(
    `✅ Super administrator ${action} in database "${mongoose.connection.name}".`,
  );
  console.log("Remove the BOOTSTRAP_ADMIN_* values from the environment after this one-time setup.");
}
