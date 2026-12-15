import { Router } from 'express';
import * as ctrl from '../controllers/admin.controller.js';
import { requireAdmin } from '../middleware/requireAdmin.js';

// loginLimit: middleware giới hạn số lần đăng nhập để chống dò mật khẩu (hoặc null để tắt).
export function adminRouter({ loginLimit }) {
  const router = Router();
  // Dữ liệu khách hàng: không cho trình duyệt hay proxy lưu lại.
  router.use((req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });

  router.post('/login', ...(loginLimit ? [loginLimit] : []), ctrl.login); // POST /api/admin/login

  router.use(requireAdmin); // mọi route bên dưới đều cần đăng nhập
  router.post('/logout', ctrl.logout); // POST /api/admin/logout
  router.get('/me', ctrl.me); // GET /api/admin/me
  router.get('/orders', ctrl.listOrders); // GET /api/admin/orders?status=&page=
  router.patch('/orders/:code', ctrl.changeStatus); // PATCH /api/admin/orders/:code  { status }
  return router;
}
