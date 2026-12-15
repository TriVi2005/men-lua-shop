import 'dotenv/config';
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { initDb, pool } from '../src/db.js';

const app = createApp({ limits: false });

before(async () => {
  await initDb();
});

after(async () => {
  await pool.end();
});

test('lấy danh sách sản phẩm', async () => {
  const res = await request(app).get('/api/products');
  assert.equal(res.status, 200);
  assert.ok(res.body.some((p) => p.id === 'binh-lam-song'));
  assert.equal(typeof res.body[0].price, 'number');
});

test('lọc theo loại', async () => {
  const res = await request(app).get('/api/products').query({ category: 'Bát' });
  assert.equal(res.status, 200);
  assert.ok(res.body.length > 0);
  assert.ok(res.body.every((p) => p.category === 'Bát'));
});

test('tìm theo tên, không phân biệt hoa thường', async () => {
  const res = await request(app).get('/api/products').query({ q: 'men lam' });
  assert.equal(res.status, 200);
  assert.ok(res.body.length > 0);
  assert.ok(res.body.every((p) => p.name.toLowerCase().includes('men lam')));
});

test('sắp xếp giá tăng dần', async () => {
  const res = await request(app).get('/api/products').query({ sort: 'price_asc' });
  const prices = res.body.map((p) => p.price);
  assert.deepEqual(prices, [...prices].sort((a, b) => a - b));
});

test('từ chối kiểu sắp xếp lạ', async () => {
  const res = await request(app).get('/api/products').query({ sort: 'price; DROP TABLE products' });
  assert.equal(res.status, 400);
});

test('request sai thì trả 400, không phải 500', async () => {
  for (const url of [
    '/api/products?q=a&q=b', // tham số lặp lại: Express đưa vào thành mảng
    '/api/products?category=a&category=b',
    '/api/products?sort=constructor', // thuộc tính có sẵn của mọi object, không phải kiểu sắp xếp
    '/api/products?q=%00', // PostgreSQL không lưu được ký tự NUL
    '/api/products/%00',
    '/api/products/%E0', // mã hóa URL sai
  ]) {
    const res = await request(app).get(url);
    assert.equal(res.status, 400, url);
    assert.ok(res.body.error, url);
  }
});

test('xem một sản phẩm', async () => {
  const res = await request(app).get('/api/products/bat-sen');
  assert.equal(res.status, 200);
  assert.equal(res.body.name, 'Bát Men Lam Vẽ Rồng');
  assert.equal(res.body.image, '/images/bat-sen.jpg');
});

test('trả 404 khi sản phẩm không tồn tại', async () => {
  const res = await request(app).get('/api/products/khong-co');
  assert.equal(res.status, 404);
});
