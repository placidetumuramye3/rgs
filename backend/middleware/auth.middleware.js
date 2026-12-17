import jwt from 'jsonwebtoken';
import { collection, getRoles } from '../config/mongo-store.js';

function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error('JWT_SECRET must be configured with at least 32 characters.');
  }
  return secret;
}

export function signAccessToken(user) {
  return jwt.sign(
    { email: user.email },
    getJwtSecret(),
    {
      subject: String(user.id),
      expiresIn: process.env.JWT_EXPIRES_IN || '8h',
      issuer: 'school-management-api',
      audience: 'school-management-frontend',
    },
  );
}

export async function requireAuth(req, res, next) {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Authentication is required.' });
  }

  let payload;
  try {
    payload = jwt.verify(header.slice(7), getJwtSecret(), {
      issuer: 'school-management-api',
      audience: 'school-management-frontend',
    });
  } catch {
    return res.status(401).json({ message: 'Your session is invalid or has expired.' });
  }

  try {
    const userId = Number(payload.sub);
    if (!Number.isSafeInteger(userId) || userId <= 0) {
      return res.status(401).json({ message: 'Your session is invalid or has expired.' });
    }
    const user = await collection('users').findOne({ id: userId, is_active: true });
    if (!user) {
      return res.status(401).json({ message: 'This account is unavailable.' });
    }
    req.auth = { userId, email: payload.email, roles: await getRoles(userId) };
    return next();
  } catch (error) {
    return next(error);
  }
}

export function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.auth?.roles?.some((role) => allowedRoles.includes(role))) {
      return res.status(403).json({ message: 'You do not have permission to perform this action.' });
    }
    return next();
  };
}
