import { useState } from 'react';
import { PotSvg } from './PotSvg.jsx';

// Ảnh thật nếu sản phẩm có ảnh; không có ảnh, hoặc ảnh tải lỗi, thì vẽ hình SVG thay vào.
export function ProductPicture({ p }) {
  const [broken, setBroken] = useState(false);
  if (!p.image || broken) return <PotSvg p={p} />;
  return (
    <img className="pic" src={p.image} alt={p.name} loading="lazy" decoding="async" onError={() => setBroken(true)} />
  );
}
