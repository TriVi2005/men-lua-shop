import 'dotenv/config';
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { initDb, pool } from '../src/db.js';
import { setAdmin } from '../src/services/auth.service.js';

// Người quản trị, sản phẩm và đơn hàng ở đây chỉ dùng cho test, cuối cùng sẽ xóa hết.
const ADMIN = 'test-quan-tri';
const PASSWORD = 'mat-khau-de-test';
const JAR = 'test-hu-admin'; // tồn kho 10
const codes = [];
const app = createApp({ limits: false, notify: async () => {} });

const login = (password = PASSWORD, username = ADMIN) => request(app).post('/api/admin/login').send({ username, password });
const cookieOf = (res) => res.headers['set-cookie'][0].split(';')[0];
const setStatus = (code, status) => request(app).patch(`/api/admin/orders/${code}`).set('Cookie', cookie).send({ status });
const stock = async () => (await pool.query('SELECT stock FROM products WHERE id = $1', [JAR])).rows[0].stock;

async function newOrder(quantity = 1, paymentMethod = 'cod') {
  const res = await request(app).post('/api/orders').send({
    customer: { name: 'Khách Test', phone: '0912345678', address: '12 đường Thử, quận Mẫu' },
    paymentMethod,
    items: [{ productId: JAR, quantity }],
  });
  assert.equal(res.status, 201);
  codes.push(res.body.code);
  return res.body.code;
}

let cookie;

before(async () => {
  await initDb();
  await pool.query(
    `INSERT INTO products (id, name, category, shape, pattern, price, size, description, stock, position)
     VALUES ($1, $1, 'Test', 'jar', 'lam', 100000, '-', '-', 10, 999)
     ON CONFLICT (id) DO UPDATE SET stock = 10`,
    [JAR]
  );
  await setAdmin(ADMIN, PASSWORD);
  cookie = cookieOf(await login());
});

after(async () => {
  await pool.query('DELETE FROM orders WHERE code = ANY($1)', [codes]);
  await pool.query('DELETE FROM products WHERE id = $1', [JAR]);
  await pool.query('DELETE FROM admins WHERE username = $1', [ADMIN]); // phiên đăng nhập tự xóa theo
  await pool.end();
});

test('chưa đăng nhập hoặc cookie giả thì mọi API quản trị trả 401', async () => {
  for (const fake of ['', 'menlua_admin=token-gia']) {
    assert.equal((await request(app).get('/api/admin/orders').set('Cookie', fake)).status, 401);
    assert.equal((await request(app).get('/api/admin/me').set('Cookie', fake)).status, 401);
    assert.equal((await request(app).patch('/api/admin/orders/MLABC123').set('Cookie', fake).send({ status: 'confirmed' })).status, 401);
  }
});

test('đăng nhập sai: cùng một lỗi dù sai tên hay sai mật khẩu', async () => {
  const wrongPassword = await login('mat-khau-sai');
  const wrongName = await login(PASSWORD, 'khong-co-ai');
  assert.equal(wrongPassword.status, 401);
  assert.equal(wrongName.status, 401);
  assert.equal(wrongPassword.body.error, wrongName.body.error);
  assert.equal(wrongPassword.headers['set-cookie'], undefined);
  assert.equal((await request(app).post('/api/admin/login').send({ username: ADMIN, password: { a: 1 } })).status, 400);
});

test('đăng nhập đúng: cookie httpOnly, database không chứa mật khẩu hay token gốc', async () => {
  const res = await login();
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, { username: ADMIN });
  assert.match(res.headers['set-cookie'][0], /HttpOnly/);
  assert.match(res.headers['set-cookie'][0], /SameSite=Strict/);

  const token = cookieOf(res).split('=')[1];
  const { rows: admins } = await pool.query('SELECT password_hash FROM admins WHERE username = $1', [ADMIN]);
  assert.ok(!admins[0].password_hash.includes(PASSWORD));
  const { rowCount } = await pool.query('SELECT 1 FROM admin_sessions WHERE token_hash = $1', [token]);
  assert.equal(rowCount, 0);
});

test('đăng xuất, hết hạn và đổi mật khẩu đều làm phiên cũ mất hiệu lực', async () => {
  const me = (c) => request(app).get('/api/admin/me').set('Cookie', c);

  const first = cookieOf(await login());
  assert.equal((await me(first)).status, 200);
  assert.equal((await request(app).post('/api/admin/logout').set('Cookie', first)).status, 204);
  assert.equal((await me(first)).status, 401);

  const second = cookieOf(await login());
  await pool.query(
    `UPDATE admin_sessions SET expires_at = NOW() - interval '1 second'
     WHERE admin_id = (SELECT id FROM admins WHERE username = $1)`,
    [ADMIN]
  );
  assert.equal((await me(second)).status, 401);

  const third = cookieOf(await login());
  await setAdmin(ADMIN, PASSWORD);
  assert.equal((await me(third)).status, 401);

  cookie = cookieOf(await login()); // các test sau dùng phiên mới
});

test('giới hạn số lần đăng nhập', async () => {
  const limited = createApp({ limits: { login: { windowMs: 60_000, max: 2 } } });
  const attempt = () => request(limited).post('/api/admin/login').send({});
  assert.equal((await attempt()).status, 400);
  assert.equal((await attempt()).status, 400);
  assert.equal((await attempt()).status, 429);
});

test('danh sách đơn: lọc theo trạng thái, kèm món hàng và số đơn', async () => {
  const code = await newOrder(2);
  const res = await request(app).get('/api/admin/orders?status=pending').set('Cookie', cookie);
  assert.equal(res.status, 200);
  assert.equal(res.headers['cache-control'], 'no-store');
  assert.ok(res.body.orders.every((o) => o.status === 'pending'));
  assert.equal(res.body.total, res.body.counts.pending);

  const order = res.body.orders.find((o) => o.code === code);
  assert.equal(order.items[0].quantity, 2);
  assert.equal(order.customer.phone, '0912345678');
  assert.deepEqual(order.nextStatuses, ['confirmed', 'cancelled']);

  for (const query of ['status=constructor', 'status=pending&status=cancelled', 'page=0', 'page=abc']) {
    assert.equal((await request(app).get(`/api/admin/orders?${query}`).set('Cookie', cookie)).status, 400, query);
  }
});

test('đơn đi đúng thứ tự trạng thái, khách tra cứu thấy trạng thái mới', async () => {
  const code = await newOrder();
  assert.equal((await setStatus(code, 'completed')).status, 409); // không được nhảy cóc
  for (const status of ['confirmed', 'shipping', 'completed']) {
    assert.equal((await setStatus(code, status)).status, 200, status);
  }
  assert.equal((await setStatus(code, 'cancelled')).status, 409); // đơn đã hoàn thành thì không hủy được

  const seen = await request(app).get(`/api/orders/${code}`).query({ phone: '0912345678' });
  assert.equal(seen.body.status, 'completed');
});

test('status lạ trả 400, đơn không có trả 404', async () => {
  const code = await newOrder();
  for (const bad of ['da-giao', 'constructor', ['confirmed'], undefined]) {
    assert.equal((await setStatus(code, bad)).status, 400);
  }
  assert.equal((await setStatus('ML000000X', 'confirmed')).status, 404);
});

test('hủy đơn trả hàng về kho đúng một lần, kể cả khi hai người cùng bấm', async () => {
  const before = await stock();
  const code = await newOrder(3, 'bank');
  assert.equal(await stock(), before - 3);

  const results = await Promise.all([setStatus(code, 'cancelled'), setStatus(code, 'cancelled')]);
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
  assert.equal(await stock(), before);

  // Đơn đã hủy không còn hiện tài khoản để chuyển tiền.
  const seen = await request(app).get(`/api/orders/${code}`).query({ phone: '0912345678' });
  assert.equal(seen.body.bankTransfer, null);
});
