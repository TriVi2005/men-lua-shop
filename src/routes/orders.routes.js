import { Router } from 'express';
import * as ctrl from '../controllers/orders.controller.js';

// limit: middleware giới hạn số lần đặt hàng (hoặc null để tắt). notify: hàm gửi email xác nhận.
export function ordersRouter({ limit, notify }) {
  const router = Router();
  const guard = limit ? [limit] : [];
  router.post('/', ...guard, ctrl.create(notify)); // POST /api/orders
  router.get('/:code', ...guard, ctrl.detail); // GET /api/orders/:code?phone=  (giới hạn luôn để chống dò mã đơn)
  return router;
}
