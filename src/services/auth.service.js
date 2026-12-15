// Đăng nhập cho người quản trị. Mật khẩu và phiên đăng nhập đều không lưu ở dạng gốc trong database.
import { createHash, randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { pool } from '../db.js';
import { HttpError } from '../httpError.js';

const scrypt = promisify(scryptCallback);
export const SESSION_MS = 8 * 60 * 60_000; // 8 giờ
const MIN_PASSWORD = 10;
const MAX_PASSWORD = 200;

// scrypt cố ý chạy chậm để khó dò mật khẩu. Salt ngẫu nhiên làm hai người trùng mật khẩu vẫn có hash khác nhau.
async function hashPassword(password) {
  const salt = randomBytes(16);
  const hash = await scrypt(password, salt, 64);
  return `${salt.toString('hex')}:${hash.toString('hex')}`;
}

async function checkPassword(password, stored) {
  const [salt, hash] = stored.split(':').map((s) => Buffer.from(s, 'hex'));
  return timingSafeEqual(await scrypt(password, salt, 64), hash);
}

// Token ngẫu nhiên 32 byte nên không dò được, chỉ cần hàm băm nhanh. Lộ database cũng không lấy lại được token.
const hashToken = (token) => createHash('sha256').update(token).digest('hex');

const cleanName = (v) => (typeof v === 'string' ? v.trim().toLowerCase() : '');
const dummyHash = hashPassword(randomBytes(16).toString('hex'));

// Tạo người quản trị, hoặc đổi mật khẩu nếu tên đã có. Đổi mật khẩu thì mọi phiên cũ bị đăng xuất.
export async function setAdmin(username, password) {
  const name = cleanName(username);
  if (!/^[a-z0-9._-]{3,50}$/.test(name)) throw new Error('Tên đăng nhập cần 3 đến 50 ký tự: chữ không dấu, số, dấu . _ -');
  if (typeof password !== 'string' || password.length < MIN_PASSWORD || password.length > MAX_PASSWORD) {
    throw new Error(`Mật khẩu cần từ ${MIN_PASSWORD} đến ${MAX_PASSWORD} ký tự`);
  }
  const { rows } = await pool.query(
    `INSERT INTO admins (username, password_hash) VALUES ($1, $2)
     ON CONFLICT (username) DO UPDATE SET password_hash = EXCLUDED.password_hash
     RETURNING id`,
    [name, await hashPassword(password)]
  );
  await pool.query('DELETE FROM admin_sessions WHERE admin_id = $1', [rows[0].id]);
  return name;
}

export async function login(body) {
  const username = cleanName(body?.username);
  const password = body?.password;
  if (!username || typeof password !== 'string' || !password || password.length > MAX_PASSWORD) {
    throw new HttpError(400, 'Cần nhập tên đăng nhập và mật khẩu');
  }

  const { rows } = await pool.query('SELECT id, username, password_hash FROM admins WHERE username = $1', [username]);
  // Tên không tồn tại vẫn băm một lần, để thời gian trả lời không cho biết tên nào có thật.
  const ok = await checkPassword(password, rows[0]?.password_hash ?? (await dummyHash));
  if (!rows.length || !ok) throw new HttpError(401, 'Sai tên đăng nhập hoặc mật khẩu');

  const token = randomBytes(32).toString('base64url');
  await pool.query('DELETE FROM admin_sessions WHERE expires_at <= NOW()');
  await pool.query('INSERT INTO admin_sessions (token_hash, admin_id, expires_at) VALUES ($1, $2, $3)', [
    hashToken(token), rows[0].id, new Date(Date.now() + SESSION_MS),
  ]);
  return { token, username: rows[0].username };
}

// Trả về người quản trị của phiên này, hoặc null nếu token sai hay đã hết hạn.
export async function findSession(token) {
  if (!token) return null;
  const { rows } = await pool.query(
    `SELECT a.id, a.username FROM admin_sessions s JOIN admins a ON a.id = s.admin_id
     WHERE s.token_hash = $1 AND s.expires_at > NOW()`,
    [hashToken(token)]
  );
  return rows[0] ?? null;
}

export async function logout(token) {
  await pool.query('DELETE FROM admin_sessions WHERE token_hash = $1', [hashToken(token)]);
}
