import 'dotenv/config';
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { initDb, pool } from '../src/db.js';
import { vietQr } from '../src/services/vietqr.js';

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

test('từ chối body quá lớn bằng 413', async () => {
  const res = await request(app).post('/api/orders').send({ x: 'a'.repeat(30_000) });
  assert.equal(res.status, 413);
});

test('nhiều người cùng mua món cuối: chỉ một người mua được', async () => {
  const BUYERS = 5;
  await pool.query('UPDATE products SET stock = 1 WHERE id = $1', [CUP]);

  // Chỉ gửi nhiều request cùng lúc thì chưa chắc chúng chồng lên nhau. Vì vậy test tự khóa dòng sản phẩm trước,
  // đợi đến khi mọi đơn đều đang chờ khóa, rồi mới mở khóa cho chúng tranh nhau.
  const blocker = await pool.connect();
  let results;
  try {
    await blocker.query('BEGIN');
    await blocker.query('SELECT 1 FROM products WHERE id = $1 FOR UPDATE', [CUP]);
    const pending = Promise.all(Array.from({ length: BUYERS }, () => order([{ productId: CUP, quantity: 1 }])));

    let waiting = 0;
    for (let i = 0; i < 100 && waiting < BUYERS; i++) {
      await new Promise((r) => setTimeout(r, 20));
      const { rows } = await pool.query(
        `SELECT count(*)::int AS n FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'`
      );
      waiting = rows[0].n;
    }
    await blocker.query('COMMIT');
    results = await pending;
    for (const r of results) if (r.status === 201) codes.push(r.body.code);
    assert.equal(waiting, BUYERS, 'mọi đơn phải cùng chờ khóa thì test mới có ý nghĩa');
  } finally {
    blocker.release();
  }

  // Thiếu FOR UPDATE thì các đơn sau cũng tưởng còn hàng, và chỉ bị CHECK (stock >= 0) chặn lại bằng lỗi 500.
  assert.deepEqual(results.map((r) => r.status).sort(), [201, ...Array(BUYERS - 1).fill(409)]);
  assert.equal(await stockOf(CUP), 0);
});

test('emailQueued chỉ là true khi khách có email và server đang bật gửi mail', async () => {
  const saved = process.env.MAIL_TRANSPORT;
  await pool.query('UPDATE products SET stock = 5 WHERE id = $1', [VASE]);
  try {
    for (const [mode, email, expected] of [
      ['smtp', 'khach@example.com', true],
      ['smtp', '', false],
      ['none', 'khach@example.com', false],
    ]) {
      process.env.MAIL_TRANSPORT = mode;
      const res = await order([{ productId: VASE, quantity: 1 }], { customer: { ...customer, email } });
      assert.equal(res.status, 201);
      codes.push(res.body.code);
      assert.equal(res.body.emailQueued, expected, `${mode} / "${email}"`);
    }
  } finally {
    if (saved === undefined) delete process.env.MAIL_TRANSPORT;
    else process.env.MAIL_TRANSPORT = saved;
  }
});

test('đơn chuyển khoản có thông tin tài khoản, đơn COD thì không', async () => {
  const KEYS = ['BANK_NAME', 'BANK_BIN', 'BANK_ACCOUNT', 'BANK_HOLDER'];
  const saved = KEYS.map((k) => process.env[k]);
  await pool.query('UPDATE products SET stock = 5 WHERE id = $1', [VASE]);
  const items = [{ productId: VASE, quantity: 1 }];
  try {
    for (const k of KEYS) delete process.env[k];
    const cod = await order(items);
    codes.push(cod.body.code);
    assert.equal(cod.body.bankTransfer, null);

    const bank = await order(items, { paymentMethod: 'bank' });
    codes.push(bank.body.code);
    assert.equal(bank.body.bankTransfer.sample, true); // chưa khai báo tài khoản: phải báo là dữ liệu mẫu
    assert.equal(bank.body.bankTransfer.amount, 630000);
    assert.equal(bank.body.bankTransfer.content, bank.body.code);
    assert.match(bank.body.bankTransfer.qr, /0006000000/); // mã ngân hàng mẫu không có thật, quét cũng không chuyển được

    Object.assign(process.env, { BANK_NAME: 'NH Thử', BANK_ACCOUNT: '123', BANK_HOLDER: 'NGUYEN THU' });
    const found = await request(app).get(`/api/orders/${bank.body.code}`).query({ phone: customer.phone });
    assert.deepEqual(found.body.bankTransfer, {
      bankName: 'NH Thử', account: '123', holder: 'NGUYEN THU', amount: 630000, content: bank.body.code, qr: null, sample: false,
    }); // chưa khai báo BANK_BIN thì không có mã QR

    process.env.BANK_BIN = '970436';
    const withQr = await request(app).get(`/api/orders/${bank.body.code}`).query({ phone: customer.phone });
    assert.equal(withQr.body.bankTransfer.qr, vietQr({ bin: '970436', account: '123', amount: 630000, content: bank.body.code }));

    // Xưởng xác nhận đã nhận tiền thì không hiện tài khoản nữa, để khách không chuyển lần hai.
    await pool.query("UPDATE orders SET status = 'confirmed' WHERE code = $1", [bank.body.code]);
    const paid = await request(app).get(`/api/orders/${bank.body.code}`).query({ phone: customer.phone });
    assert.equal(paid.body.bankTransfer, null);
  } finally {
    KEYS.forEach((k, i) => { if (saved[i] === undefined) delete process.env[k]; else process.env[k] = saved[i]; });
  }
});

test('VietQR: đúng chuẩn, và không tạo mã khi thông tin ngân hàng sai', () => {
  // Ví dụ đã công bố của VietQR: ACB, 1.000₫, nội dung "Chuyen tien", mã kiểm tra BBB8.
  assert.equal(
    vietQr({ bin: '970416', account: '257678859', amount: 1000, content: 'Chuyen tien' }),
    '00020101021238530010A0000007270123000697041601092576788590208QRIBFTTA5303704540410005802VN62150811Chuyen tien6304BBB8'
  );
  for (const wrong of [{ bin: undefined }, { bin: '97041' }, { account: '' }, { account: '12-34' }]) {
    assert.equal(vietQr({ bin: '970416', account: '257678859', amount: 1000, content: 'ML1', ...wrong }), null);
  }
});

test('tra cứu đơn cần đúng cả mã và số điện thoại', async () => {
  const ok = await request(app).get(`/api/orders/${codes[0]}`).query({ phone: customer.phone });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.total, 430000);
  assert.equal(ok.body.items[0].name, CUP);

  const wrong = await request(app).get(`/api/orders/${codes[0]}`).query({ phone: '0999999999' });
  assert.equal(wrong.status, 404);
});
