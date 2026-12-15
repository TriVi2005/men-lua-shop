import * as orders from '../services/orders.service.js';
import { mailEnabled } from '../services/mail.service.js';

// notify: hàm báo cho khách sau khi đặt hàng (gửi email). Truyền từ ngoài vào để test thay được bằng hàm giả.
export function create(notify) {
  return async (req, res) => {
    const order = await orders.createOrder(req.body);
    // emailQueued: server sẽ thử gửi email, chưa chắc đã gửi được (kết quả gửi chỉ có sau khi đã trả lời khách).
    res.status(201).json({ ...order, emailQueued: Boolean(order.customer.email) && mailEnabled() });
    // Gửi email sau khi đã trả kết quả: khách không phải chờ, và mail lỗi cũng không làm hỏng đơn đã lưu.
    Promise.resolve()
      .then(() => notify(order))
      .catch((err) => console.error(`Không gửi được email cho đơn ${order.code}:`, err.message));
  };
}

export async function detail(req, res) {
  res.json(await orders.getOrder(req.params.code, req.query.phone));
}

export function shippingRules(req, res) {
  res.json({ freeShipFrom: orders.FREE_SHIP_FROM, shippingFee: orders.SHIPPING_FEE });
}
