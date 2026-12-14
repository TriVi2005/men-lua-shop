import { fmt, stockText } from '../lib/format.js';

// Phòng trưng bày 3D: vòng tròn sản phẩm do World3D vẽ, phần này chỉ là chữ và nút phía trên.
// product: món đang đứng giữa vòng (World3D báo lên qua onFront).
export function Gallery({ ref, stickRef, product, error, onPrev, onNext, onOpen, onAdd }) {
  return (
    <section className="gallery" id="gallery" aria-label="Phòng trưng bày 3D" ref={ref}>
      <div className="gStick" ref={stickRef}>
        <div className="gHead">
          <span className="tag">Phòng trưng bày 3D</span>
          <h2>Cả bộ sưu tập trên một vòng xoay</h2>
          <p>Cuộn tiếp hoặc kéo sang ngang để xoay. Món ở chính giữa là món bạn đang xem.</p>
        </div>
        <div className="gCard">
          <button className="gArrow" aria-label="Món trước" onClick={onPrev}>‹</button>
          <div className="gInfo" aria-live="polite">
            {product ? (
              <>
                <strong>{product.name}</strong>
                <span>{product.category} · {stockText(product)} · <b>{fmt(product.price)}</b></span>
              </>
            ) : (
              <strong>{error || 'Đang tải sản phẩm...'}</strong>
            )}
          </div>
          <button className="gArrow" aria-label="Món sau" onClick={onNext}>›</button>
          {product && (
            <div className="row">
              <button className="btn ghost" onClick={() => onOpen(product.id)}>Xem chi tiết</button>
              <button className="btn fire" disabled={!product.stock} style={product.stock ? undefined : { opacity: .5 }} onClick={() => onAdd(product.id)}>
                {product.stock ? 'Thêm vào giỏ' : 'Hết hàng'}
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
