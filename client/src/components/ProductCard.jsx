import { useEffect, useRef, useState } from 'react';
import { fmt, stockText } from '../lib/format.js';
import { ProductPicture } from './ProductPicture.jsx';

export function ProductCard({ p, reduced, onOpen, onAdd }) {
  const ref = useRef(null);
  // Thẻ bay lên khi cuộn tới (class "pre" là trạng thái trước khi hiện).
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setShown(true);
        io.disconnect();
      }
    }, { threshold: .15 });
    io.observe(ref.current);
    return () => io.disconnect();
  }, []);

  // Nghiêng thẻ theo vị trí chuột. Đổi biến CSS trực tiếp thay vì state, để không vẽ lại component mỗi lần chuột nhúc nhích.
  function tilt(e) {
    if (reduced || !shown || e.pointerType !== 'mouse') return;
    const r = ref.current.getBoundingClientRect();
    ref.current.style.setProperty('--ry', ((e.clientX - r.left) / r.width - .5) * 10 + 'deg');
    ref.current.style.setProperty('--rx', -((e.clientY - r.top) / r.height - .5) * 10 + 'deg');
  }
  function untilt() {
    ref.current.style.removeProperty('--rx');
    ref.current.style.removeProperty('--ry');
  }

  return (
    <article ref={ref} className={shown || reduced ? 'card' : 'card pre'} onPointerMove={tilt} onPointerLeave={untilt}>
      <button className="fig" aria-label={`Xem chi tiết ${p.name}`} onClick={() => onOpen(p.id)}>
        <ProductPicture p={p} />
      </button>
      <div className="body">
        <h3>{p.name}</h3>
        <span className="meta">{p.category} · {p.size} · {stockText(p)}</span>
        <div className="foot">
          <span className="price">{fmt(p.price)}</span>
          <button className="add" disabled={!p.stock} style={p.stock ? undefined : { opacity: .5 }} onClick={() => onAdd(p.id)}>
            {p.stock ? 'Thêm vào giỏ' : 'Hết hàng'}
          </button>
        </div>
      </div>
    </article>
  );
}
