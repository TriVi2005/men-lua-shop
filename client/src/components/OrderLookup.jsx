import { useState } from 'react';
import { getOrder } from '../api.js';
import { fmtDate, orderStatus } from '../lib/format.js';
import { Modal } from './Modal.jsx';
import { OrderSummary } from './OrderSummary.jsx';

// Hộp tra cứu đơn: cần đúng cả mã đơn và số điện thoại lúc đặt.
export function OrderLookup({ open, onClose }) {
  return (
    <Modal open={open} onClose={onClose} label="Tra cứu đơn hàng">
      <LookupBody onClose={onClose} />
    </Modal>
  );
}

function LookupBody({ onClose }) {
  const [form, setForm] = useState({ code: '', phone: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [order, setOrder] = useState(null);

  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    const code = form.code.replace(/\s/g, '').toUpperCase();
    const phone = form.phone.replace(/\s/g, '');
    const problem = !/^ML[0-9A-Z]{6}$/.test(code) ? 'Mã đơn gồm ML và 6 ký tự, ví dụ ML1A2B3C.'
      : !/^0\d{9}$/.test(phone) ? 'Số điện thoại cần đủ 10 chữ số, bắt đầu bằng 0.'
      : '';
    setError(problem);
    setOrder(null);
    if (problem) return;

    setLoading(true);
    try {
      setOrder(await getOrder(code, phone));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <div className="dHead">
        <h2>Tra cứu đơn hàng</h2>
        <button className="x" aria-label="Đóng" onClick={onClose}>×</button>
      </div>
      <form className="co" noValidate onSubmit={submit}>
        <div className="two">
          <label>Mã đơn<input className="field" name="code" autoComplete="off" autoCapitalize="characters" spellCheck="false" placeholder="ML1A2B3C" value={form.code} onChange={change} required /></label>
          <label>Số điện thoại đặt hàng<input className="field" name="phone" inputMode="tel" autoComplete="tel" placeholder="0912345678" value={form.phone} onChange={change} required /></label>
        </div>
        <p className="err" role="alert">{error}</p>
        <button className="btn fire" type="submit" disabled={loading}>{loading ? 'Đang tìm...' : 'Tra cứu'}</button>
      </form>
      <div aria-live="polite">
        {order && (
          <div className="co result">
            <div>
              <h3>Đơn {order.code} <span className="status">{orderStatus(order.status)}</span></h3>
              <p className="note">Đặt lúc {fmtDate(order.createdAt)}</p>
              <p>Giao tới {order.customer.name}, {order.customer.address}.</p>
              {order.customer.note && <p>Ghi chú: {order.customer.note}</p>}
            </div>
            <OrderSummary order={order} />
          </div>
        )}
      </div>
    </>
  );
}
