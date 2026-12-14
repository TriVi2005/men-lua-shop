import { useEffect, useRef, useState } from 'react';
import { createWorld } from '../world/createWorld.js';
import { PotSvg } from './PotSvg.jsx';

// Gắn thế giới 3D vào trang. React chỉ lo tạo và dọn; mọi chuyển động nằm trong createWorld.
// sections: ref tới các phần trang mà camera bám theo. control: ref để nút ‹ › điều khiển vòng xoay.
export function World3D({ sections, products, reduced, onFront, control }) {
  const canvas = useRef(null);
  const [failed, setFailed] = useState(false);

  // Vòng lặp vẽ đọc giá trị mới nhất qua ref, không cần tạo lại thế giới khi các giá trị này đổi.
  const reducedRef = useRef(reduced);
  const onFrontRef = useRef(onFront);
  useEffect(() => {
    reducedRef.current = reduced;
    onFrontRef.current = onFront;
  });

  useEffect(() => {
    let world;
    try {
      world = createWorld({
        canvas: canvas.current,
        story: sections.story.current,
        gallery: sections.gallery.current,
        stick: sections.stick.current,
        shop: sections.shop.current,
        isReduced: () => reducedRef.current,
        onFront: (id) => onFrontRef.current(id),
      });
    } catch (err) {
      console.warn('Không tạo được cảnh 3D, dùng ảnh tĩnh thay thế:', err);
      setFailed(true);
      return;
    }
    control.current = world;
    return () => {
      control.current = null;
      world.dispose();
    };
  }, [sections, control]);

  useEffect(() => {
    if (products.length) control.current?.setProducts(products);
  }, [products, control]);

  if (failed) {
    return (
      <div className="fallback" style={{ display: 'grid' }}>
        <PotSvg p={{ name: 'Bình men lam', shape: 'vase', pattern: 'lam' }} />
      </div>
    );
  }
  return <canvas id="world" ref={canvas} aria-hidden="true" />;
}
