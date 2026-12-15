import { Router } from 'express';
import * as ctrl from '../controllers/orders.controller.js';

// createLimit, lookupLimit: middleware giới hạn số lần đặt hàng và số lần tra cứu (hoặc null để tắt).
// notify: hàm gửi email xác nhận.
export function ordersRouter({ createLimit, lookupLimit, notify }) {
  const router = Router();
  const guard = (limit) => (limit ? [limit] : []);
  router.post('/', ...guard(createLimit), ctrl.create(notify)); // POST /api/orders
  router.get('/:code', ...guard(lookupLimit), ctrl.detail); // GET /api/orders/:code?phone=  (giới hạn luôn để chống dò mã đơn)
  return router;
}
