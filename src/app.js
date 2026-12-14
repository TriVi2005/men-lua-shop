import express from 'express';
import { fileURLToPath } from 'node:url';
import { productsRouter } from './routes/products.routes.js';
import { ordersRouter } from './routes/orders.routes.js';
import { shippingRules } from './controllers/orders.controller.js';
import { HttpError } from './httpError.js';

// Tách app khỏi index.js để test dùng được app mà không cần mở cổng mạng.
export const app = express();

app.use(express.json({ limit: '20kb' }));

// Trang web nằm trong thư mục public, cùng địa chỉ với API nên không cần CORS.
app.use(express.static(fileURLToPath(new URL('../public', import.meta.url))));

app.use('/api/products', productsRouter);
app.use('/api/orders', ordersRouter);
app.get('/api/shipping', shippingRules);

// Express 5 tự chuyển lỗi của hàm async xuống đây, nên controller không cần try/catch.
app.use('/api', (req, res) => res.status(404).json({ error: 'Không có API này' }));

app.use((err, req, res, next) => {
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Body không phải JSON hợp lệ' });
  console.error(err);
  res.status(500).json({ error: 'Lỗi server' });
});
