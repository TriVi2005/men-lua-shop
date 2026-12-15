import pg from 'pg';
import { PRODUCTS } from './data/products.js';

// Pool giữ sẵn vài kết nối tới PostgreSQL để dùng lại.
export const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });

// PostgreSQL khởi động lại hoặc mất mạng thì kết nối phát sự kiện 'error'. Không ai nghe sự kiện này thì Node thoát
// cả tiến trình. Ở đây chỉ ghi log: pool tự bỏ kết nối hỏng và mở kết nối mới ở lần truy vấn sau.
pool.on('connect', (client) => {
  client.on('error', (err) => console.error('Mất kết nối PostgreSQL:', err.message)); // gồm cả kết nối đang giữa transaction
});
pool.on('error', () => {}); // pool báo lại lỗi của kết nối đang rảnh, đã ghi log ở trên

// Mỗi câu lệnh chạy riêng, không gộp thành một chuỗi. Gộp lại thì PostgreSQL coi là một transaction và giữ khóa
// nhiều bảng cùng lúc, có thể deadlock với đơn đang đặt ở một server khác.
const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS products (
    id          TEXT PRIMARY KEY,
    name        TEXT NOT NULL,
    category    TEXT NOT NULL,
    shape       TEXT NOT NULL,
    pattern     TEXT NOT NULL,
    color       TEXT,
    price       INTEGER NOT NULL CHECK (price >= 0),
    size        TEXT NOT NULL,
    description TEXT NOT NULL,
    stock       INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
    position    INTEGER NOT NULL DEFAULT 0
  )`,
  `CREATE TABLE IF NOT EXISTS orders (
    id             SERIAL PRIMARY KEY,
    code           TEXT NOT NULL UNIQUE,
    customer_name  TEXT NOT NULL,
    phone          TEXT NOT NULL,
    address        TEXT NOT NULL,
    note           TEXT NOT NULL DEFAULT '',
    payment_method TEXT NOT NULL CHECK (payment_method IN ('cod', 'bank')),
    subtotal       INTEGER NOT NULL,
    shipping_fee   INTEGER NOT NULL,
    total          INTEGER NOT NULL,
    status         TEXT NOT NULL DEFAULT 'pending',
    created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS order_items (
    id         SERIAL PRIMARY KEY,
    order_id   INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    product_id TEXT NOT NULL REFERENCES products(id),
    name       TEXT NOT NULL,     -- lưu lại tên và giá lúc mua, để sau này đổi giá không làm sai đơn cũ
    unit_price INTEGER NOT NULL,
    quantity   INTEGER NOT NULL CHECK (quantity > 0)
  )`,
  `CREATE TABLE IF NOT EXISTS admins (
    id            SERIAL PRIMARY KEY,
    username      TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS admin_sessions (
    token_hash TEXT PRIMARY KEY,
    admin_id   INTEGER NOT NULL REFERENCES admins(id) ON DELETE CASCADE,
    expires_at TIMESTAMPTZ NOT NULL
  )`,
  // PostgreSQL không tự tạo index cho khóa ngoại. Cần cho việc lấy món theo đơn.
  `CREATE INDEX IF NOT EXISTS order_items_order_id_idx ON order_items (order_id)`,
  // Cột thêm sau khi bảng đã có dữ liệu: ADD COLUMN IF NOT EXISTS để database cũ tự được nâng cấp.
  `ALTER TABLE products ADD COLUMN IF NOT EXISTS image TEXT`,
  `ALTER TABLE orders ADD COLUMN IF NOT EXISTS email TEXT NOT NULL DEFAULT ''`,
];

// Tạo bảng nếu chưa có, rồi thêm hoặc cập nhật sản phẩm mẫu.
// Khi sản phẩm đã có: cập nhật thông tin hiển thị (tên, ảnh, giá...) theo file dữ liệu,
// nhưng KHÔNG ghi đè stock, vì tồn kho đã thay đổi theo các đơn hàng thật.
export async function initDb() {
  for (const statement of SCHEMA) await pool.query(statement);
  for (const [i, p] of PRODUCTS.entries()) {
    await pool.query(
      `INSERT INTO products (id, name, category, shape, pattern, color, image, price, size, description, stock, position)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
       ON CONFLICT (id) DO UPDATE SET
         name = EXCLUDED.name, category = EXCLUDED.category, shape = EXCLUDED.shape,
         pattern = EXCLUDED.pattern, color = EXCLUDED.color, image = EXCLUDED.image,
         price = EXCLUDED.price, size = EXCLUDED.size, description = EXCLUDED.description,
         position = EXCLUDED.position`,
      [p.id, p.name, p.category, p.shape, p.pattern, p.color ?? null, p.image ?? null, p.price, p.size, p.description, p.stock, i]
    );
  }
}
