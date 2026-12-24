import bcrypt from "bcryptjs";
import { z } from "zod";
import { collection, getRoles, writeAudit } from "../config/mongo-store.js";
import { signAccessToken } from "../middleware/auth.middleware.js";

const loginSchema = z.object({
  email: z.string().trim().email().max(190),
  password: z.string().min(1).max(128),
});

function publicUser(user, roles) {
  return {
    id: user.id,
    fullName: user.full_name,
    email: user.email,
    phone: user.phone ?? null,
    avatarUrl: user.avatar_url ?? null,
    roles,
  };
}

export async function login(req, res, next) {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: "Enter a valid email and password." });
    }

    const email = parsed.data.email.toLowerCase();
    const user = await collection("users").findOne({ email });
    if (
      !user ||
      !user.is_active ||
      !(await bcrypt.compare(parsed.data.password, user.password_hash))
    ) {
      return res.status(401).json({ message: "Email or password is incorrect." });
    }

    const roles = await getRoles(user.id);
    if (!roles.length) {
      return res
        .status(403)
        .json({ message: "This account has no assigned role. Contact the school administrator." });
    }

    await collection("users").updateOne({ _id: user._id }, { $set: { last_login_at: new Date() } });
    await writeAudit({
      userId: user.id,
      action: "login",
      entityType: "user",
      entityId: user.id,
      ipAddress: req.ip,
    });

    return res.json({
      message: "Login successful.",
      token: signAccessToken(user),
      user: publicUser(user, roles),
    });
  } catch (error) {
    return next(error);
  }
}

export async function getCurrentUser(req, res, next) {
  try {
    const user = await collection("users").findOne({ id: Number(req.auth.userId) });
    if (!user || !user.is_active) {
      return res.status(401).json({ message: "This account is unavailable." });
    }
    return res.json({ user: publicUser(user, await getRoles(user.id)) });
  } catch (error) {
    return next(error);
  }
}

export async function logout(req, res, next) {
  try {
    await writeAudit({
      userId: Number(req.auth.userId),
      action: "logout",
      entityType: "user",
      entityId: req.auth.userId,
      ipAddress: req.ip,
    });
    return res.json({ message: "Logged out. Please discard your access token." });
  } catch (error) {
    return next(error);
  }
}
