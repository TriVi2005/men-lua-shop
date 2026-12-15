import { fmt, fmtDate, orderStatus } from '../lib/format.js';

// Tên nút ứng với trạng thái mà đơn sẽ chuyển sang.
const ACTION = { confirmed: 'Xác nhận đơn', shipping: 'Bắt đầu giao', completed: 'Đã giao xong', cancelled: 'Hủy đơn' };

// Đơn chuyển khoản: chỉ xác nhận sau khi đã thấy tiền trong tài khoản.
const actionLabel = (order, status) =>
  status === 'confirmed' && order.paymentMethod === 'bank' ? 'Đã nhận tiền, xác nhận đơn' : ACTION[status];

export function OrderCard({ order: o, busy, onStatus }) {
  const c = o.customer;
  return (
    <article className="admCard" aria-label={`Đơn ${o.code}`}>
      <div className="admTop">
        <h2>{o.code}</h2>
        <span className={`status st-${o.status}`}>{orderStatus(o.status)}</span>
        <time dateTime={o.createdAt}>{fmtDate(o.createdAt)}</time>
      </div>
      <div className="admCols">
        <div>
          <strong>{c.name}</strong>
          <p><a href={`tel:${c.phone}`}>{c.phone}</a></p>
          {c.email && <p>{c.email}</p>}
          <p>{c.address}</p>
          {c.note && <p>Ghi chú: {c.note}</p>}
        </div>
        <div className="sum flat">
          {o.items.map((i) => (
            <div key={i.productId}><span>{i.name} × {i.quantity}</span><span>{fmt(i.lineTotal)}</span></div>
          ))}
          <div><span>Phí giao hàng</span><span>{o.shippingFee ? fmt(o.shippingFee) : 'Miễn phí'}</span></div>
          <div className="tot"><span>{o.paymentMethod === 'cod' ? 'Thu khi giao' : 'Chuyển khoản'}</span><span>{fmt(o.total)}</span></div>
        </div>
      </div>
      {o.nextStatuses.length > 0 && (
        <div className="admActions">
          {o.nextStatuses.map((s) => (
            <button key={s} className={s === 'cancelled' ? 'btn ghost' : 'btn pri'} disabled={busy} onClick={() => onStatus(o, s)}>{actionLabel(o, s)}</button>
          ))}
        </div>
      )}
    </article>
  );
}
