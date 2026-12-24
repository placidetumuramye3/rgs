import mongoose from "mongoose";

export function collection(name) {
  if (mongoose.connection.readyState !== 1) {
    throw new Error("MongoDB is not connected.");
  }
  return mongoose.connection.collection(name);
}

export async function nextId(name) {
  const counters = collection("sequences");
  const countersId = `sequence:${name}`;
  const existing = await counters.findOne({ _id: countersId });
  if (!existing) {
    const last = await collection(name)
      .find({}, { projection: { id: 1 } })
      .sort({ id: -1 })
      .limit(1)
      .next();
    await counters.updateOne(
      { _id: countersId },
      { $setOnInsert: { value: Number(last?.id) || 0 } },
      { upsert: true },
    );
  }
  const result = await counters.findOneAndUpdate(
    { _id: countersId },
    { $inc: { value: 1 } },
    { returnDocument: "after" },
  );
  return result?.value?.value ?? result?.value;
}

export async function getRoles(userId) {
  const links = await collection("user_roles")
    .find({ user_id: Number(userId) })
    .toArray();
  if (!links.length) return [];
  const roles = await collection("roles")
    .find({ id: { $in: links.map((link) => link.role_id) } }, { projection: { name: 1 } })
    .sort({ name: 1 })
    .toArray();
  return roles.map((role) => role.name);
}

export async function writeAudit({ userId, action, entityType, entityId, details, ipAddress }) {
  const id = await nextId("audit_logs");
  await collection("audit_logs").insertOne({
    _id: id,
    id,
    user_id: userId ?? null,
    action,
    entity_type: entityType ?? null,
    entity_id: entityId == null ? null : String(entityId),
    details: details ?? null,
    ip_address: ipAddress ?? null,
    created_at: new Date(),
  });
}

export async function ensureMongoIndexes() {
  await collection("users").createIndex({ email: 1 }, { unique: true });
  await collection("user_roles").createIndex({ user_id: 1, role_id: 1 }, { unique: true });
  await collection("student_account_links").createIndex({ user_id: 1 }, { unique: true });
  await collection("student_account_links").createIndex({ student_id: 1 }, { unique: true });
  await collection("guardian_account_links").createIndex({ user_id: 1 }, { unique: true });
}
