import { useEffect, useRef } from 'react';
import { fmt } from '../lib/format.js';
import { ProductPicture } from './ProductPicture.jsx';

// Ngăn giỏ hàng trượt ra từ cạnh phải.
export function CartDrawer({ open, onClose, cart, rules, onLimit, onCheckout }) {
  const closeBtn = useRef(null);

  useEffect(() => {
    if (open) closeBtn.current.focus();
  }, [open]);

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [onClose]);

  function increase(p, quantity) {
    if (quantity >= cart.maxOf(p.id)) onLimit(p);
    else cart.setQty(p.id, quantity + 1);
  }

  const { lines, subtotal, fee, total } = cart;
  return (
    <>
      <div className={open ? 'shade on' : 'shade'} onClick={onClose} />
      {/* inert: khi đóng, các nút bên trong không nhận focus bằng phím Tab */}
      <aside id="cart" className={open ? 'open' : ''} aria-label="Giỏ hàng" aria-hidden={!open} inert={!open}>
        <div className="dHead">
          <h2>Giỏ hàng</h2>
          <button className="x" ref={closeBtn} aria-label="Đóng giỏ hàng" onClick={onClose}>×</button>
        </div>
        <div id="lines">
          {lines.length === 0 && (
            <p className="empty">Giỏ hàng đang trống.<br /><a href="#shop" onClick={onClose}>Xem sản phẩm</a></p>
          )}
          {lines.map(({ product: p, quantity }) => (
            <div className="line" key={p.id}>
              <ProductPicture p={p} />
              <div>
                <strong>{p.name}</strong>
                <div className="meta">{fmt(p.price)}</div>
                <button className="rm" onClick={() => cart.setQty(p.id, 0)}>Xóa</button>
              </div>
              <div className="qty">
                <button aria-label="Giảm" onClick={() => cart.setQty(p.id, quantity - 1)}>−</button>
                <span>{quantity}</span>
                <button aria-label="Tăng" onClick={() => increase(p, quantity)}>+</button>
              </div>
            </div>
          ))}
        </div>
        <div className="sum">
          <div><span>Tạm tính</span><span>{fmt(subtotal)}</span></div>
          <div><span>Phí giao hàng</span><span>{fee ? fmt(fee) : 'Miễn phí'}</span></div>
          <div className="tot"><span>Tổng cộng</span><span>{fmt(total)}</span></div>
          <p className="note">{subtotal && subtotal < rules.freeShipFrom ? `Mua thêm ${fmt(rules.freeShipFrom - subtotal)} để được miễn phí giao hàng.` : ''}</p>
          <button className="btn fire" disabled={!lines.length} style={{ opacity: lines.length ? 1 : .5 }} onClick={onCheckout}>Đặt hàng</button>
        </div>
      </aside>
    </>
  );
}
