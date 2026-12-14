import { useEffect, useState } from 'react';

const KEY = 'menlua-motion';

// Bật/tắt hiệu ứng chuyển động. Lần đầu theo cài đặt hệ điều hành (prefers-reduced-motion),
// sau đó theo nút "Hiệu ứng" và được nhớ trong localStorage.
// Trả về [reduced, toggle]: reduced = true nghĩa là đang ở chế độ ít chuyển động.
export function useMotion() {
  const [reduced, setReduced] = useState(() => {
    let rm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    try {
      const saved = localStorage.getItem(KEY);
      if (saved) rm = saved === 'off';
    } catch { /* trình duyệt chặn localStorage: dùng mặc định */ }
    return rm;
  });

  // Class "calm" trên <html> tắt mọi animation/transition bằng CSS.
  useEffect(() => {
    document.documentElement.classList.toggle('calm', reduced);
  }, [reduced]);

  const toggle = () => {
    const next = !reduced;
    setReduced(next);
    try { localStorage.setItem(KEY, next ? 'off' : 'on'); } catch { /* bỏ qua */ }
  };

  return [reduced, toggle];
}
