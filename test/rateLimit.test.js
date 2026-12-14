import { test } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import request from 'supertest';
import { rateLimit } from '../src/middleware/rateLimit.js';
import { createApp } from '../src/app.js';
import { orderEmail } from '../src/services/mail.service.js';

test('rateLimit: quá số lần cho phép thì trả 429 kèm Retry-After', async () => {
  const app = express();
  app.get('/', rateLimit({ windowMs: 60_000, max: 2 }), (req, res) => res.send('ok'));

  assert.equal((await request(app).get('/')).status, 200);
  const second = await request(app).get('/');
  assert.equal(second.status, 200);
  assert.equal(second.headers['ratelimit-remaining'], '0');

  const third = await request(app).get('/');
  assert.equal(third.status, 429);
  assert.ok(Number(third.headers['retry-after']) > 0);
});

test('rateLimit: hết khoảng thời gian thì được gửi lại', async () => {
  const app = express();
  app.get('/', rateLimit({ windowMs: 50, max: 1 }), (req, res) => res.send('ok'));

  assert.equal((await request(app).get('/')).status, 200);
  assert.equal((await request(app).get('/')).status, 429);
  await new Promise((r) => setTimeout(r, 60));
  assert.equal((await request(app).get('/')).status, 200);
});

test('app: giới hạn số lần gọi API đặt hàng', async () => {
  // Body sai nên bị từ chối ở bước kiểm tra dữ liệu, không cần database.
  const app = createApp({ limits: { api: { windowMs: 60_000, max: 100 }, orders: { windowMs: 60_000, max: 2 } } });
  assert.equal((await request(app).post('/api/orders').send({})).status, 400);
  assert.equal((await request(app).post('/api/orders').send({})).status, 400);
  const blocked = await request(app).post('/api/orders').send({});
  assert.equal(blocked.status, 429);
  assert.match(blocked.body.error, /thử lại sau/);
});

test('email xác nhận: có mã đơn, tổng tiền và thoát ký tự HTML do khách nhập', () => {
  const mail = orderEmail({
    code: 'MLABC123', paymentMethod: 'cod', shippingFee: 0, total: 1200000,
    customer: { name: '<b>Lan</b>', address: '12 Lò Gốm' },
    items: [{ name: 'Bình', quantity: 2, lineTotal: 1200000 }],
  });
  assert.match(mail.subject, /MLABC123/);
  assert.match(mail.text, /1\.200\.000₫/);
  assert.ok(!mail.html.includes('<b>Lan</b>'));
  assert.ok(mail.html.includes('&#60;b&#62;Lan'));
});
