import { useEffect, useRef, useState } from 'react';

// bump: tăng lên mỗi lần thêm vào giỏ, để nút giỏ nảy lên một cái.
export function Header({ reduced, onToggleMotion, count, bump, onOpenCart, onLookup }) {
  const cartBtn = useRef(null);
  const header = useRef(null);
  const menuBtn = useRef(null);
  const [menuOpen, setMenuOpen] = useState(false); // chỉ có tác dụng trên màn hình hẹp, nơi menu thu vào nút ☰

  useEffect(() => {
    if (!bump) return;
    const el = cartBtn.current;
    el.classList.remove('bump');
    void el.offsetWidth; // ép trình duyệt tính lại để animation chạy lại từ đầu
    el.classList.add('bump');
  }, [bump]);

  // Khi menu đang mở: Esc hoặc bấm ra ngoài thì đóng.
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      setMenuOpen(false);
      menuBtn.current.focus();
    };
    const onDown = (e) => !header.current.contains(e.target) && setMenuOpen(false);
    addEventListener('keydown', onKey);
    addEventListener('pointerdown', onDown);
    return () => {
      removeEventListener('keydown', onKey);
      removeEventListener('pointerdown', onDown);
    };
  }, [menuOpen]);

  const closeMenu = () => setMenuOpen(false);

  return (
    <header ref={header}>
      <a className="logo" href="#top" aria-label="Men Lửa, về đầu trang" onClick={closeMenu}>
        <svg width="26" height="30" viewBox="0 0 26 30" aria-hidden="true">
          <path d="M9 1h8v2c0 3 1 4 3 6 4 4 5 8 4 13-1 5-5 7-11 7S3 27 2 22C1 17 2 13 6 9c2-2 3-3 3-6z" fill="#ff6a2b" />
          <path d="M5 15h16" stroke="#0a1347" strokeWidth="2.5" />
        </svg>
        Men Lửa
      </a>
      <nav id="menu" aria-label="Chính" className={menuOpen ? 'open' : ''}>
        <a href="#s1" onClick={closeMenu}>Bộ sưu tập</a>
        <a href="#gallery" onClick={closeMenu}>Trưng bày 3D</a>
        <a href="#shop" onClick={closeMenu}>Cửa hàng</a>
        <a href="#ship" onClick={closeMenu}>Giao hàng</a>
        <a href="#contact" onClick={closeMenu}>Liên hệ</a>
        <button className="navBtn" onClick={() => { closeMenu(); onLookup(); }}>Tra cứu đơn</button>
        <button className="motionBtn" aria-pressed={!reduced} onClick={onToggleMotion}>
          {reduced ? 'Hiệu ứng: Tắt' : 'Hiệu ứng: Bật'}
        </button>
      </nav>
      <button className="cartBtn" ref={cartBtn} aria-label="Mở giỏ hàng" onClick={() => { closeMenu(); onOpenCart(); }}>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M5 7h14l-1.5 12h-11z" />
          <path d="M9 7a3 3 0 0 1 6 0" />
        </svg>
        <b>{count}</b>
      </button>
      <button className="menuBtn" ref={menuBtn} aria-label="Menu" aria-expanded={menuOpen} aria-controls="menu" onClick={() => setMenuOpen(!menuOpen)}>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <path d={menuOpen ? 'M6 6l12 12M18 6L6 18' : 'M4 7h16M4 12h16M4 17h16'} />
        </svg>
      </button>
    </header>
  );
}
