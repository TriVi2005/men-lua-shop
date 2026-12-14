import { useEffect, useRef } from 'react';

// bump: tăng lên mỗi lần thêm vào giỏ, để nút giỏ nảy lên một cái.
export function Header({ reduced, onToggleMotion, count, bump, onOpenCart }) {
  const cartBtn = useRef(null);

  useEffect(() => {
    if (!bump) return;
    const el = cartBtn.current;
    el.classList.remove('bump');
    void el.offsetWidth; // ép trình duyệt tính lại để animation chạy lại từ đầu
    el.classList.add('bump');
  }, [bump]);

  return (
    <header>
      <a className="logo" href="#top" aria-label="Men Lửa, về đầu trang">
        <svg width="26" height="30" viewBox="0 0 26 30" aria-hidden="true">
          <path d="M9 1h8v2c0 3 1 4 3 6 4 4 5 8 4 13-1 5-5 7-11 7S3 27 2 22C1 17 2 13 6 9c2-2 3-3 3-6z" fill="#ff6a2b" />
          <path d="M5 15h16" stroke="#0a1347" strokeWidth="2.5" />
        </svg>
        Men Lửa
      </a>
      <nav aria-label="Chính">
        <a href="#s1">Bộ sưu tập</a>
        <a href="#gallery">Trưng bày 3D</a>
        <a href="#shop">Cửa hàng</a>
        <a href="#ship">Giao hàng</a>
        <a href="#contact">Liên hệ</a>
      </nav>
      <button className="motionBtn" aria-pressed={!reduced} onClick={onToggleMotion}>
        {reduced ? 'Hiệu ứng: Tắt' : 'Hiệu ứng: Bật'}
      </button>
      <button className="cartBtn" ref={cartBtn} aria-label="Mở giỏ hàng" onClick={onOpenCart}>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M5 7h14l-1.5 12h-11z" />
          <path d="M9 7a3 3 0 0 1 6 0" />
        </svg>
        <b>{count}</b>
      </button>
    </header>
  );
}
