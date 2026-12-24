import bcrypt from "bcryptjs";
import { z } from "zod";
import { collection, getRoles, nextId, writeAudit } from "../config/mongo-store.js";

const createUserSchema = z.object({
  fullName: z.string().trim().min(2).max(160),
  email: z.string().trim().email().max(190),
  phone: z.string().trim().max(30).optional().nullable(),
  password: z.string().min(12).max(128),
  role: z.string().trim().min(1).max(40),
});

const privilegedRoles = ["super_admin", "school_admin"];

export async function listUsers(req, res, next) {
  try {
    const canSeePrivilegedUsers = req.auth.roles.includes("super_admin");
    const [users, links, allRoles] = await Promise.all([
      collection("users").find({}).sort({ created_at: -1, id: -1 }).toArray(),
      collection("user_roles").find({}).toArray(),
      collection("roles").find({}).sort({ name: 1 }).toArray(),
    ]);
    const rolesById = new Map(allRoles.map((role) => [role.id, role.name]));
    const linksByUser = new Map();
    for (const link of links) {
      const roleName = rolesById.get(link.role_id);
      if (!roleName) continue;
      const names = linksByUser.get(link.user_id) ?? [];
      names.push(roleName);
      linksByUser.set(link.user_id, names);
    }
    const visibleUsers = users.filter(
      (user) =>
        canSeePrivilegedUsers ||
        !(linksByUser.get(user.id) ?? []).some((role) => privilegedRoles.includes(role)),
    );
    const visibleRoles = allRoles.filter(
      (role) => canSeePrivilegedUsers || !privilegedRoles.includes(role.name),
    );
    return res.json({
      users: visibleUsers.map((user) => ({
        id: user.id,
        fullName: user.full_name,
        email: user.email,
        phone: user.phone ?? null,
        isActive: Boolean(user.is_active),
        createdAt: user.created_at ?? null,
        roles: linksByUser.get(user.id) ?? [],
      })),
      roles: visibleRoles.map(({ name, description }) => ({ name, description })),
    });
  } catch (error) {
    return next(error);
  }
}

export async function createUser(req, res, next) {
  const parsed = createUserSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      message: "Enter a name, valid email, role, and a password of at least 12 characters.",
    });
  }

  const data = {
    ...parsed.data,
    email: parsed.data.email.toLowerCase(),
    phone: parsed.data.phone?.trim() || null,
  };
  const canAssignPrivilegedRole = req.auth.roles.includes("super_admin");
  if (!canAssignPrivilegedRole && privilegedRoles.includes(data.role)) {
    return res
      .status(403)
      .json({ message: "Only a master administrator can assign administrator roles." });
  }

  try {
    const role = await collection("roles").findOne({ name: data.role });
    if (!role) return res.status(400).json({ message: "Select a valid role." });
    if (await collection("users").findOne({ email: data.email })) {
      return res.status(409).json({ message: "An account with this email already exists." });
    }

    const id = await nextId("users");
    const now = new Date();
    await collection("users").insertOne({
      _id: id,
      id,
      full_name: data.fullName,
      email: data.email,
      phone: data.phone,
      avatar_url: null,
      password_hash: await bcrypt.hash(data.password, 12),
      is_active: true,
      created_at: now,
      updated_at: now,
    });
    const userRoleId = await nextId("user_roles");
    await collection("user_roles").insertOne({
      _id: userRoleId,
      id: userRoleId,
      user_id: id,
      role_id: role.id,
    });
    await writeAudit({
      userId: req.auth.userId,
      action: "admin_user_created",
      entityType: "user",
      entityId: id,
      details: { role: data.role, email: data.email },
      ipAddress: req.ip,
    });
    return res.status(201).json({
      user: {
        id,
        fullName: data.fullName,
        email: data.email,
        phone: data.phone,
        isActive: true,
        roles: [data.role],
      },
      message: "User account created.",
    });
  } catch (error) {
    if (error.code === 11000)
      return res.status(409).json({ message: "An account with this email already exists." });
    return next(error);
  }
}
