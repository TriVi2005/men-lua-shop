import { useEffect, useState } from 'react';

const KEY = 'menlua-cart';
const MAX_PER_ITEM = 20; // giống giới hạn ở server

function loadCart() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || {};
  } catch {
    return {};
  }
}

// Giỏ hàng dạng { productId: số lượng }, lưu trong localStorage để tải lại trang không mất.
// Tổng tiền ở đây chỉ để hiển thị; số tiền thật do server tính lại khi đặt hàng.
export function useCart(byId, rules) {
  const [items, setItems] = useState(loadCart);

  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(items)); } catch { /* bỏ qua */ }
  }, [items]);

  const maxOf = (id) => Math.min(MAX_PER_ITEM, byId[id]?.stock ?? 0);

  // Mỗi khi tải lại danh sách sản phẩm: bỏ món không còn bán, giảm số lượng nếu kho không đủ.
  useEffect(() => {
    if (!Object.keys(byId).length) return;
    setItems((cur) => {
      const next = {};
      for (const [id, n] of Object.entries(cur)) {
        const max = Math.min(MAX_PER_ITEM, byId[id]?.stock ?? 0);
        if (max >= 1) next[id] = Math.min(n, max);
      }
      return next;
    });
  }, [byId]);

  // Thêm n chiếc; trả về số chiếc thực sự thêm được (có thể ít hơn n nếu kho không đủ).
  function add(id, n = 1) {
    const have = items[id] || 0;
    const added = Math.max(0, Math.min(n, maxOf(id) - have));
    if (added) setItems({ ...items, [id]: have + added });
    return added;
  }

  // Đặt số lượng; nhỏ hơn 1 thì xóa khỏi giỏ.
  function setQty(id, n) {
    const { [id]: _removed, ...rest } = items;
    setItems(n < 1 ? rest : { ...items, [id]: Math.min(n, maxOf(id)) });
  }

  const lines = Object.entries(items)
    .filter(([id]) => byId[id])
    .map(([id, quantity]) => ({ product: byId[id], quantity }));
  const subtotal = lines.reduce((s, l) => s + l.product.price * l.quantity, 0);
  const fee = subtotal === 0 || subtotal >= rules.freeShipFrom ? 0 : rules.shippingFee;

  return {
    items,
    lines,
    count: Object.values(items).reduce((s, n) => s + n, 0),
    subtotal,
    fee,
    total: subtotal + fee,
    maxOf,
    add,
    setQty,
    clear: () => setItems({}),
  };
}
