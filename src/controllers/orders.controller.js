import * as orders from '../services/orders.service.js';

// notify: hàm báo cho khách sau khi đặt hàng (gửi email). Truyền từ ngoài vào để test thay được bằng hàm giả.
export function create(notify) {
  return async (req, res) => {
    const order = await orders.createOrder(req.body);
    res.status(201).json(order);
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
