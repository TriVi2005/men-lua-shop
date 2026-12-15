import { useState } from 'react';
import { createOrder } from '../api.js';
import { fmt } from '../lib/format.js';
import { Modal } from './Modal.jsx';

export function Checkout({ open, onClose, cart, onPlaced, onFailed }) {
  return (
    <Modal open={open} onClose={onClose} label="Đặt hàng">
      <CheckoutBody cart={cart} onClose={onClose} onPlaced={onPlaced} onFailed={onFailed} />
    </Modal>
  );
}

const EMPTY = { name: '', phone: '', email: '', address: '', note: '', paymentMethod: 'cod' };

// Kiểm tra ngay trên trình duyệt cho nhanh; server vẫn kiểm tra lại lần nữa.
function check(f) {
  if (!f.name.trim()) return 'Vui lòng nhập họ tên.';
  if (!/^0\d{9}$/.test(f.phone.replace(/\s/g, ''))) return 'Số điện thoại cần đủ 10 chữ số, bắt đầu bằng 0.';
  if (f.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) return 'Email không hợp lệ.';
  if (f.address.trim().length < 8) return 'Vui lòng nhập địa chỉ đầy đủ.';
  return '';
}

function CheckoutBody({ cart, onClose, onPlaced, onFailed }) {
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [order, setOrder] = useState(null);

  // Một hàm cho mọi ô nhập: name của input trùng với tên trường trong form.
  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    const problem = check(form);
    setError(problem);
    if (problem) return;

    setSending(true);
    try {
      const { paymentMethod, ...customer } = form;
      const placed = await createOrder({
        customer: { ...customer, phone: customer.phone.replace(/\s/g, '') },
        paymentMethod,
        items: cart.lines.map((l) => ({ productId: l.product.id, quantity: l.quantity })),
      });
      setOrder(placed);
      onPlaced(placed);
    } catch (err) {
      setError(err.message);
      onFailed(); // tồn kho có thể đã đổi: tải lại để giỏ và danh sách đúng
    } finally {
      setSending(false);
    }
  }

  if (order) {
    const c = order.customer;
    return (
      <div className="co">
        <h2 style={{ fontSize: 32 }}>Đã đặt đơn {order.code}</h2>
        <p>
          Cảm ơn {c.name}. Đơn sẽ giao tới {c.address}, nhân viên sẽ gọi {c.phone} để xác nhận.
          {order.emailQueued && ` Email xác nhận đang được gửi tới ${c.email}. Nếu không thấy email, bạn vẫn dùng được mã đơn ở trên.`}
        </p>
        <div className="sum" style={{ padding: 0, border: 0 }}>
          {order.items.map((i) => (
            <div key={i.productId}><span>{i.name} × {i.quantity}</span><span>{fmt(i.lineTotal)}</span></div>
          ))}
          <div><span>Phí giao hàng</span><span>{order.shippingFee ? fmt(order.shippingFee) : 'Miễn phí'}</span></div>
          <div><span>Thanh toán</span><span>{order.paymentMethod === 'cod' ? 'Khi nhận hàng' : 'Chuyển khoản'}</span></div>
          <div className="tot"><span>Tổng cộng</span><span>{fmt(order.total)}</span></div>
        </div>
        <p className="note">Đơn đã được lưu vào database. Tra cứu lại bằng GET /api/orders/{order.code}?phone={c.phone}</p>
        <button className="btn fire" onClick={onClose}>Tiếp tục mua sắm</button>
      </div>
    );
  }

  return (
    <>
      <div className="dHead">
        <h2>Thông tin giao hàng</h2>
        <button className="x" aria-label="Đóng" onClick={onClose}>×</button>
      </div>
      <form className="co" noValidate onSubmit={submit}>
        <div className="two">
          <label>Họ và tên<input className="field" name="name" autoComplete="name" value={form.name} onChange={change} required /></label>
          <label>Số điện thoại<input className="field" name="phone" inputMode="tel" autoComplete="tel" placeholder="0912345678" value={form.phone} onChange={change} required /></label>
        </div>
        <label>Email (không bắt buộc, để nhận email xác nhận đơn)<input className="field" name="email" type="email" autoComplete="email" placeholder="ban@example.com" value={form.email} onChange={change} /></label>
        <label>Địa chỉ nhận hàng<input className="field" name="address" autoComplete="street-address" value={form.address} onChange={change} required /></label>
        <label>Ghi chú<textarea className="field" name="note" placeholder="Giao giờ hành chính, gọi trước khi đến..." value={form.note} onChange={change} /></label>
        <div>
          <strong>Thanh toán</strong>
          <div className="pay">
            <label><input type="radio" name="paymentMethod" value="cod" checked={form.paymentMethod === 'cod'} onChange={change} /> Khi nhận hàng</label>
            <label><input type="radio" name="paymentMethod" value="bank" checked={form.paymentMethod === 'bank'} onChange={change} /> Chuyển khoản</label>
          </div>
        </div>
        <div className="sum" style={{ padding: 0, border: 0 }}>
          <div className="tot"><span>Tổng cộng</span><span>{fmt(cart.total)}</span></div>
        </div>
        <p className="err" role="alert">{error}</p>
        <button className="btn fire" type="submit" disabled={sending}>{sending ? 'Đang gửi đơn...' : 'Xác nhận đặt hàng'}</button>
      </form>
    </>
  );
}
