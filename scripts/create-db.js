// Tạo database ghi trong DATABASE_URL nếu chưa có, để không cần dùng psql.
import 'dotenv/config';
import pg from 'pg';

const url = new URL(process.env.DATABASE_URL);
const name = url.pathname.slice(1);
if (!/^\w+$/.test(name)) {
  console.error(`Tên database không hợp lệ: "${name}"`);
  process.exit(1);
}

// Kết nối vào database mặc định "postgres" để tạo database mới.
url.pathname = '/postgres';
const client = new pg.Client({ connectionString: url.toString() });

try {
  await client.connect();
  const { rowCount } = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [name]);
  if (rowCount) {
    console.log(`Database "${name}" đã có sẵn.`);
  } else {
    // Tên database không truyền được bằng $1, nên đã kiểm tra chỉ gồm chữ, số, gạch dưới ở trên.
    await client.query(`CREATE DATABASE "${name}"`);
    console.log(`Đã tạo database "${name}".`);
  }
} catch (err) {
  console.error('Không tạo được database:', err.message);
  process.exitCode = 1;
} finally {
  await client.end();
}
