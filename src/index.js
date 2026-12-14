import 'dotenv/config'; // nạp biến môi trường từ file .env
import { createApp, PUBLIC_DIR } from './app.js';
import { initDb } from './db.js';

const port = process.env.PORT || 4100;

await initDb();
createApp({ staticDir: PUBLIC_DIR }).listen(port, () => {
  console.log(`Men Lửa đang chạy tại http://localhost:${port}`);
});
