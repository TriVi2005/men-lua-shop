import express from 'express';
import { fileURLToPath } from 'node:url';
import { productsRouter } from './routes/products.routes.js';
import { ordersRouter } from './routes/orders.routes.js';
import { adminRouter } from './routes/admin.routes.js';
import { shippingRules } from './controllers/orders.controller.js';
import { rateLimit } from './middleware/rateLimit.js';
import { sendOrderConfirmation } from './services/mail.service.js';
import { HttpError } from './httpError.js';

const DEFAULT_LIMITS = {
  api: { windowMs: 60_000, max: 120 }, // mọi API: 120 request mỗi phút cho một IP
  orders: { windowMs: 15 * 60_000, max: 10 }, // đặt hàng: 10 lần mỗi 15 phút
  lookup: { windowMs: 15 * 60_000, max: 20 }, // tra cứu đơn: đếm riêng, để khách xem đơn nhiều lần vẫn đặt hàng được
  login: { windowMs: 15 * 60_000, max: 10 }, // đăng nhập quản trị: 10 lần mỗi 15 phút, chống dò mật khẩu
};

// Tạo app bằng hàm để test truyền được cấu hình riêng (tắt giới hạn, thay hàm gửi email),
// và để test dùng app mà không cần mở cổng mạng.
//   limits: false để tắt giới hạn số request; nhóm nào không truyền thì dùng DEFAULT_LIMITS
//   notify: hàm gọi sau khi đặt hàng thành công, mặc định gửi email xác nhận
//   staticDirs: các thư mục file tĩnh mà Express phục vụ (giao diện React đã build, ảnh sản phẩm)
export function createApp({ limits = DEFAULT_LIMITS, notify = sendOrderConfirmation, staticDirs = [] } = {}) {
  const app = express();
  const limiter = (group, message) => (limits ? rateLimit({ ...DEFAULT_LIMITS[group], ...limits[group], message }) : null);

  // Khi chạy sau proxy (Nginx, Render...) thì req.ip là IP của proxy; đặt TRUST_PROXY là số lớp proxy để lấy IP thật của khách.
  if (process.env.TRUST_PROXY) app.set('trust proxy', Number(process.env.TRUST_PROXY));

  app.use(express.json({ limit: '20kb' }));

  // Giao diện nằm cùng địa chỉ với API nên không cần CORS.
  // extensions: để /admin mở được file admin.html.
  for (const dir of staticDirs) app.use(express.static(dir, { extensions: ['html'] }));

  if (limits) app.use('/api', limiter('api', 'Quá nhiều request'));
  app.use('/api/products', productsRouter);
  app.use('/api/orders', ordersRouter({
    createLimit: limiter('orders', 'Bạn đặt hàng quá nhiều lần'),
    lookupLimit: limiter('lookup', 'Bạn tra cứu quá nhiều lần'),
    notify,
  }));
  app.use('/api/admin', adminRouter({ loginLimit: limiter('login', 'Bạn đăng nhập quá nhiều lần') }));
  app.get('/api/shipping', shippingRules);

  // Express 5 tự chuyển lỗi của hàm async xuống đây, nên controller không cần try/catch.
  app.use('/api', (req, res) => res.status(404).json({ error: 'Không có API này' }));

  app.use((err, req, res, next) => {
    if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Body không phải JSON hợp lệ' });
    if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Dữ liệu gửi lên quá lớn' });
    // Lỗi do request sai: Express tự gắn mã 4xx (ví dụ URL mã hóa sai), còn 22021 là mã của PostgreSQL
    // khi chuỗi có ký tự không lưu được (ví dụ ký tự NUL).
    if (err.status >= 400 && err.status < 500) return res.status(err.status).json({ error: 'Request không hợp lệ' });
    if (err.code === '22021') return res.status(400).json({ error: 'Dữ liệu có ký tự không hợp lệ' });
    console.error(err);
    res.status(500).json({ error: 'Lỗi server' });
  });

  return app;
}

export const CLIENT_DIST = fileURLToPath(new URL('../client/dist', import.meta.url)); // kết quả của "npm run build"
export const PUBLIC_DIR = fileURLToPath(new URL('../public', import.meta.url)); // ảnh sản phẩm: public/images
