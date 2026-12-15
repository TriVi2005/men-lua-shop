// Tạo người quản trị hoặc đổi mật khẩu:  npm run admin:create
// Script hỏi tên và mật khẩu. Chạy tự động thì truyền biến môi trường ADMIN_USERNAME và ADMIN_PASSWORD.
import 'dotenv/config';
import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';
import { initDb, pool } from '../src/db.js';
import { setAdmin } from '../src/services/auth.service.js';

let hidden = false; // true: không in lại phím vừa gõ, để mật khẩu không hiện trên màn hình
const output = new Writable({
  write(chunk, encoding, done) {
    if (!hidden) process.stdout.write(chunk, encoding);
    done();
  },
});

async function ask() {
  const rl = createInterface({ input: process.stdin, output, terminal: true });
  try {
    const username = await rl.question('Tên đăng nhập: ');
    process.stdout.write('Mật khẩu (ít nhất 10 ký tự, không hiện khi gõ): ');
    hidden = true;
    const password = await rl.question('');
    return { username, password };
  } finally {
    hidden = false;
    rl.close();
    process.stdout.write('\n');
  }
}

try {
  const { ADMIN_USERNAME, ADMIN_PASSWORD } = process.env;
  const { username, password } = ADMIN_USERNAME && ADMIN_PASSWORD
    ? { username: ADMIN_USERNAME, password: ADMIN_PASSWORD }
    : await ask();
  await initDb(); // tạo bảng nếu server chưa chạy lần nào
  console.log(`Đã lưu người quản trị "${await setAdmin(username, password)}". Đăng nhập tại /admin`);
} catch (err) {
  console.error('Không tạo được người quản trị:', err.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
