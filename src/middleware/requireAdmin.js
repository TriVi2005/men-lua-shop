import { findSession } from '../services/auth.service.js';
import { HttpError } from '../httpError.js';

export const SESSION_COOKIE = 'menlua_admin';

export const sessionToken = (req) =>
  (req.headers.cookie ?? '').match(new RegExp(`(?:^|;\\s*)${SESSION_COOKIE}=([\\w-]+)`))?.[1] ?? '';

// Chặn mọi request không có phiên đăng nhập hợp lệ.
export async function requireAdmin(req, res, next) {
  const admin = await findSession(sessionToken(req));
  if (!admin) throw new HttpError(401, 'Bạn cần đăng nhập');
  req.admin = admin;
  next();
}
