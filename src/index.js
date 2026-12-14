import 'dotenv/config'; // nạp biến môi trường từ file .env
import { app } from './app.js';
import { initDb } from './db.js';

const port = process.env.PORT || 4100;

await initDb();
app.listen(port, () => {
  console.log(`Men Lửa đang chạy tại http://localhost:${port}`);
});
