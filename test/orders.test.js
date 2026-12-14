import 'dotenv/config';
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { initDb, pool } from '../src/db.js';

// Test dùng hai sản phẩm riêng để không đụng tới tồn kho của sản phẩm thật. Cuối cùng sẽ xoá hết.
const CUP = 'test-chen';  // 400.000₫, còn 2
const VASE = 'test-binh'; // 600.000₫, còn 5
const codes = [];

// Thay hàm gửi email bằng hàm giả: chỉ ghi lại đơn nào đã được "gửi", không gửi thật.
const notified = [];
const app = createApp({ limits: false, notify: async (o) => { notified.push(o); } });

const customer = { name: 'Nguyễn Văn Test', phone: '0912345678', address: '12 đường Thử, quận Mẫu' };
const order = (items, extra = {}) =>
  request(app).post('/api/orders').send({ customer, paymentMethod: 'cod', items, ...extra });
const stockOf = async (id) => (await pool.query('SELECT stock FROM products WHERE id = $1', [id])).rows[0].stock;

before(async () => {
  await initDb();
  for (const [id, price, stock] of [[CUP, 400000, 2], [VASE, 600000, 5]]) {
    await pool.query(
      `INSERT INTO products (id, name, category, shape, pattern, price, size, description, stock, position)
       VALUES ($1, $1, 'Test', 'cup', 'lam', $2, '-', '-', $3, 999)
       ON CONFLICT (id) DO UPDATE SET price = $2, stock = $3`,
      [id, price, stock]
    );
  }
});

after(async () => {
  await pool.query('DELETE FROM orders WHERE code = ANY($1)', [codes]);
  await pool.query('DELETE FROM order_items WHERE product_id = ANY($1)', [[CUP, VASE]]);
  await pool.query('DELETE FROM products WHERE id = ANY($1)', [[CUP, VASE]]);
  await pool.end();
});

test('tạo đơn: server tự tính giá, cộng phí ship và trừ kho', async () => {
  // unitPrice: 1 là giá giả do client gửi, server phải bỏ qua.
  const res = await order([{ productId: CUP, quantity: 1, unitPrice: 1 }]);
  assert.equal(res.status, 201);
  codes.push(res.body.code);
  assert.match(res.body.code, /^ML[0-9A-Z]{6}$/);
  assert.equal(res.body.subtotal, 400000);
  assert.equal(res.body.shippingFee, 30000);
  assert.equal(res.body.total, 430000);
  assert.equal(await stockOf(CUP), 1);
});

test('miễn phí ship từ 1.000.000₫ và gộp dòng trùng sản phẩm', async () => {
  const res = await order([{ productId: VASE, quantity: 1 }, { productId: VASE, quantity: 1 }]);
  assert.equal(res.status, 201);
  codes.push(res.body.code);
  assert.equal(res.body.items.length, 1);
  assert.equal(res.body.items[0].quantity, 2);
  assert.equal(res.body.subtotal, 1200000);
  assert.equal(res.body.shippingFee, 0);
  assert.equal(await stockOf(VASE), 3);
});

test('mua quá số tồn kho thì trả 409 và không trừ kho món nào', async () => {
  const res = await order([{ productId: VASE, quantity: 1 }, { productId: CUP, quantity: 5 }]);
  assert.equal(res.status, 409);
  assert.match(res.body.error, /chỉ còn 1/);
  assert.equal(await stockOf(CUP), 1);
  assert.equal(await stockOf(VASE), 3); // dòng VASE hợp lệ cũng không bị trừ, nhờ transaction
});

test('lưu email và gọi hàm gửi email xác nhận sau khi đặt hàng', async () => {
  const res = await request(app).post('/api/orders').send({
    customer: { ...customer, email: ' Khach@Example.com ' }, paymentMethod: 'bank', items: [{ productId: VASE, quantity: 1 }],
  });
  assert.equal(res.status, 201);
  codes.push(res.body.code);
  assert.equal(res.body.customer.email, 'khach@example.com');
  await new Promise((r) => setImmediate(r)); // email được gửi sau khi trả kết quả
  assert.equal(notified.at(-1).code, res.body.code);

  const bad = await request(app).post('/api/orders').send({
    customer: { ...customer, email: 'khong-phai-email' }, paymentMethod: 'cod', items: [{ productId: VASE, quantity: 1 }],
  });
  assert.equal(bad.status, 400);
  assert.equal(await stockOf(VASE), 2);
});

test('từ chối số điện thoại sai', async () => {
  const res = await request(app).post('/api/orders')
    .send({ customer: { ...customer, phone: '12345' }, paymentMethod: 'cod', items: [{ productId: CUP, quantity: 1 }] });
  assert.equal(res.status, 400);
});

test('từ chối giỏ hàng trống, số lượng sai và sản phẩm không có', async () => {
  assert.equal((await order([])).status, 400);
  assert.equal((await order([{ productId: CUP, quantity: 0 }])).status, 400);
  assert.equal((await order([{ productId: CUP, quantity: 1.5 }])).status, 400);
  assert.equal((await order([{ productId: 'khong-co', quantity: 1 }])).status, 400);
  assert.equal((await order([{ productId: CUP, quantity: 1 }], { paymentMethod: 'tien-ao' })).status, 400);
});

test('từ chối body không phải JSON', async () => {
  const res = await request(app).post('/api/orders').set('Content-Type', 'application/json').send('{sai');
  assert.equal(res.status, 400);
});

test('tra cứu đơn cần đúng cả mã và số điện thoại', async () => {
  const ok = await request(app).get(`/api/orders/${codes[0]}`).query({ phone: customer.phone });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.total, 430000);
  assert.equal(ok.body.items[0].name, CUP);

  const wrong = await request(app).get(`/api/orders/${codes[0]}`).query({ phone: '0999999999' });
  assert.equal(wrong.status, 404);
});
