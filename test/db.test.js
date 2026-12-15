import 'dotenv/config';
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { initDb, pool } from '../src/db.js';

// Giả lập PostgreSQL khởi động lại hoặc mất mạng: ngắt đúng kết nối do test này mở.
// Nếu lỗi của kết nối không được xử lý, cả tiến trình Node sẽ thoát và test báo thất bại.
const app = createApp({ limits: false });

before(async () => {
  await initDb();
});

after(async () => {
  await pool.end();
});

const pidOf = async (client) => (await client.query('SELECT pg_backend_pid() AS pid')).rows[0].pid;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

test('mất kết nối đang rảnh trong pool: server vẫn chạy và tự kết nối lại', async () => {
  const idle = await pool.connect();
  const killer = await pool.connect();
  const pid = await pidOf(idle);
  idle.release();
  await killer.query('SELECT pg_terminate_backend($1)', [pid]);
  killer.release();
  await wait(100);
  assert.equal((await request(app).get('/api/products')).status, 200);
});

test('mất kết nối đang được dùng (giữa transaction): server vẫn chạy', async () => {
  const busy = await pool.connect();
  await busy.query('BEGIN');
  await pool.query('SELECT pg_terminate_backend($1)', [await pidOf(busy)]);
  await wait(100);
  await assert.rejects(busy.query('SELECT 1'));
  busy.release();
  assert.equal((await request(app).get('/api/products')).status, 200);
});
