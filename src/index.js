import 'dotenv/config'; // nạp biến môi trường từ file .env
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { createApp, CLIENT_DIST, PUBLIC_DIR } from './app.js';
import { initDb } from './db.js';

const port = process.env.PORT || 4100;

if (!existsSync(join(CLIENT_DIST, 'index.html'))) {
  console.warn('Chưa có giao diện đã build: chạy "npm run build" một lần, hoặc mở giao diện dev bằng "npm run dev:client".');
}

await initDb();
createApp({ staticDirs: [CLIENT_DIST, PUBLIC_DIR] }).listen(port, () => {
  console.log(`Men Lửa đang chạy tại http://localhost:${port}`);
});
