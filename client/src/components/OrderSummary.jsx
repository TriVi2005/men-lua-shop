import { useState } from 'react';
import { fmt } from '../lib/format.js';
import { BankQr } from './BankQr.jsx';

// Phần tóm tắt đơn hàng, dùng chung cho màn hình đặt hàng thành công và hộp tra cứu đơn.
export function OrderSummary({ order }) {
  return (
    <>
      <div className="sum flat">
        {order.items.map((i) => (
          <div key={i.productId}><span>{i.name} × {i.quantity}</span><span>{fmt(i.lineTotal)}</span></div>
        ))}
        <div><span>Phí giao hàng</span><span>{order.shippingFee ? fmt(order.shippingFee) : 'Miễn phí'}</span></div>
        <div><span>Thanh toán</span><span>{order.paymentMethod === 'cod' ? 'Khi nhận hàng' : 'Chuyển khoản'}</span></div>
        <div className="tot"><span>Tổng cộng</span><span>{fmt(order.total)}</span></div>
      </div>
      {order.bankTransfer && <BankInfo bank={order.bankTransfer} />}
    </>
  );
}

function BankInfo({ bank }) {
  return (
    <section className="bank" aria-label="Thông tin chuyển khoản">
      <h3>Thông tin chuyển khoản</h3>
      {bank.sample && <p className="warn">Đây là tài khoản mẫu, vui lòng không chuyển tiền.</p>}
      {bank.qr && <p>Quét mã bằng ứng dụng ngân hàng, mọi thông tin được điền sẵn.</p>}
      <div className={bank.qr ? 'bankCols' : undefined}>
        {bank.qr && <BankQr value={bank.qr} code={bank.content} />}
        <dl>
          <dt>Ngân hàng</dt><dd>{bank.bankName}</dd>
          <dt>Chủ tài khoản</dt><dd>{bank.holder}</dd>
          <dt>Số tài khoản</dt><dd>{bank.account} <CopyButton value={bank.account} label="số tài khoản" /></dd>
          <dt>Số tiền</dt><dd>{fmt(bank.amount)} <CopyButton value={String(bank.amount)} label="số tiền" /></dd>
          <dt>Nội dung</dt><dd>{bank.content} <CopyButton value={bank.content} label="nội dung chuyển khoản" /></dd>
        </dl>
      </div>
      <p className="note">Ghi đúng nội dung để xưởng biết tiền của đơn nào. Đơn được xác nhận sau khi xưởng nhận được tiền.</p>
    </section>
  );
}

function CopyButton({ value, label }) {
  const [state, setState] = useState('Chép');

  async function copy() {
    try {
      await navigator.clipboard.writeText(value); // chỉ chạy được trên HTTPS hoặc localhost
      setState('Đã chép');
    } catch {
      setState('Không chép được');
    }
  }

  return <button type="button" className="copy-btn" aria-label={`${state} ${label}`} onClick={copy} onBlur={() => setState('Chép')}>{state}</button>;
}
