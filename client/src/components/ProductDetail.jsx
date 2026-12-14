import { useState } from 'react';
import { fmt, stockText } from '../lib/format.js';
import { Modal } from './Modal.jsx';
import { ProductPicture } from './ProductPicture.jsx';

// Hộp chi tiết sản phẩm. product = null thì đóng.
export function ProductDetail({ product, maxQty, onClose, onAdd }) {
  return (
    <Modal open={!!product} onClose={onClose} label={product?.name}>
      {product && <DetailBody key={product.id} p={product} maxQty={maxQty} onClose={onClose} onAdd={onAdd} />}
    </Modal>
  );
}

function DetailBody({ p, maxQty, onClose, onAdd }) {
  const [n, setN] = useState(1);
  return (
    <div className="det">
      <div className={p.image ? 'fig photo' : 'fig'}><ProductPicture p={p} /></div>
      <div className="info">
        <div className="dHead" style={{ padding: 0, border: 0 }}>
          <span className="note">{p.category} · {stockText(p)}</span>
          <button className="x" aria-label="Đóng" onClick={onClose}>×</button>
        </div>
        <h2 style={{ fontSize: 32, margin: 0 }}>{p.name}</h2>
        <span className="price">{fmt(p.price)}</span>
        <p>{p.description}</p>
        <p>{p.size}. Làm thủ công nên kích thước và màu men có thể lệch nhẹ so với ảnh.</p>
        <div className="row" style={{ alignItems: 'center' }}>
          <div className="qty">
            <button aria-label="Giảm" onClick={() => setN(Math.max(1, n - 1))}>−</button>
            <span>{n}</span>
            <button aria-label="Tăng" onClick={() => setN(Math.min(Math.max(1, maxQty), n + 1))}>+</button>
          </div>
          <button className="btn fire" disabled={!p.stock} style={p.stock ? undefined : { opacity: .5 }}
            onClick={() => { onAdd(p.id, n); onClose(); }}>
            {p.stock ? 'Thêm vào giỏ' : 'Hết hàng'}
          </button>
        </div>
      </div>
    </div>
  );
}
