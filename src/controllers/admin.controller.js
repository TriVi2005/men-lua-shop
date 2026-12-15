import * as auth from '../services/auth.service.js';
import * as adminOrders from '../services/adminOrders.service.js';
import { SESSION_COOKIE, sessionToken } from '../middleware/requireAdmin.js';

// httpOnly: JavaScript không đọc được cookie, nên lỗi XSS không lấy được phiên đăng nhập.
// sameSite strict: trang web khác không gửi kèm được cookie này (chống CSRF).
// secure: khi chạy HTTPS thì cookie chỉ đi qua HTTPS. Sau proxy cần TRUST_PROXY để req.secure đúng.
const cookieOptions = (req) => ({ httpOnly: true, sameSite: 'strict', secure: req.secure, path: '/api/admin' });

export async function login(req, res) {
  const { token, username } = await auth.login(req.body);
  res.cookie(SESSION_COOKIE, token, { ...cookieOptions(req), maxAge: auth.SESSION_MS });
  res.json({ username });
}

export async function logout(req, res) {
  await auth.logout(sessionToken(req));
  res.clearCookie(SESSION_COOKIE, cookieOptions(req));
  res.status(204).end();
}

export function me(req, res) {
  res.json({ username: req.admin.username });
}

export async function listOrders(req, res) {
  const { status, page } = req.query;
  res.json(await adminOrders.listOrders({ status, page }));
}

export async function changeStatus(req, res) {
  res.json(await adminOrders.changeStatus(req.params.code, req.body?.status));
}
