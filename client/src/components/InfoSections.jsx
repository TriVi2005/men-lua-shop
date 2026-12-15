import { fmt } from '../lib/format.js';

// Dải thông tin giao hàng. Số tiền lấy từ server (GET /api/shipping), không viết cứng.
export function ShipBand({ rules }) {
  return (
    <section className="band ship" id="ship">
      <div className="wrap">
        <h2>Giao gốm tận tay, không lo vỡ</h2>
        <div className="facts">
          <div><strong>{fmt(rules.freeShipFrom)}</strong><p>Đơn từ mức này được miễn phí giao hàng. Đơn nhỏ hơn tính {fmt(rules.shippingFee)}.</p></div>
          <div><strong>7 ngày</strong><p>Hàng vỡ hoặc nứt khi nhận được đổi mới, chỉ cần quay video lúc mở hộp.</p></div>
          <div><strong>3 lớp</strong><p>Giấy, xốp hơi và thùng carton cứng bọc quanh từng món gốm.</p></div>
        </div>
      </div>
    </section>
  );
}

export function Footer({ onLookup }) {
  return (
    <footer className="band" id="contact">
      <div className="wrap cols">
        <div><h3>Men Lửa</h3><p>Xưởng gốm thủ công, làm theo từng mẻ nhỏ.</p><button className="linkBtn" onClick={onLookup}>Tra cứu đơn hàng</button></div>
        <div><h3>Liên hệ</h3><p>Điện thoại: 0555 123 456</p><p>Email: xinchao@menlua.example</p><p>12 đường Lò Gốm, phường Mẫu</p></div>
        <div><h3>Giờ mở cửa</h3><p>Thứ hai đến thứ bảy, 8:00 đến 18:00</p><p className="note" style={{ color: '#9aa4c9' }}>Thông tin liên hệ là dữ liệu mẫu.</p></div>
      </div>
      <p className="wrap note" style={{ color: '#9aa4c9', marginTop: 24 }}>
        Dự án học tập, không kinh doanh. Ảnh sản phẩm chỉ để minh họa, bản quyền thuộc các cửa hàng gốm có logo trên ảnh
        (Gốm Bát Tràng, Phúc Lộc Viên Minh, Thành Thủy Ceramic, Gomie Ceramic) và các tác giả gốc.
      </p>
    </footer>
  );
}
