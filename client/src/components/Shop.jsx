import { useEffect, useState } from 'react';
import { getProducts } from '../api.js';
import { CATEGORIES } from '../lib/format.js';
import { ProductCard } from './ProductCard.jsx';

// Lọc, tìm và sắp xếp đều do server làm: GET /api/products?category=&q=&sort=
// filters = { category, q, sort } do App giữ, để các nút "Xem các loại hũ" ở phần trên cũng đổi được bộ lọc.
// reloadKey: đổi giá trị này (sau khi đặt hàng) để tải lại danh sách, vì tồn kho đã thay đổi.
export function Shop({ ref, filters, onFilters, reloadKey, reduced, onOpen, onAdd }) {
  const [result, setResult] = useState({ list: null, error: '' });
  const [query, setQuery] = useState(filters.q.trim());

  // Đợi người dùng ngừng gõ 250 ms mới tìm, để không gọi API sau mỗi phím.
  useEffect(() => {
    const t = setTimeout(() => setQuery(filters.q.trim()), 250);
    return () => clearTimeout(t);
  }, [filters.q]);

  useEffect(() => {
    // Gõ nhanh hoặc đổi bộ lọc liên tục: hủy request cũ, chỉ giữ kết quả của lần hỏi mới nhất.
    const ctrl = new AbortController();
    const params = { sort: filters.sort };
    if (filters.category !== 'Tất cả') params.category = filters.category;
    if (query) params.q = query;
    getProducts(params, ctrl.signal)
      .then((list) => setResult({ list, error: '' }))
      .catch((err) => {
        if (err.name !== 'AbortError') setResult({ list: [], error: err.message });
      });
    return () => ctrl.abort();
  }, [filters.category, filters.sort, query, reloadKey]);

  const set = (patch) => onFilters({ ...filters, ...patch });
  const { list, error } = result;

  return (
    <section className="band" id="shop" ref={ref}>
      <div className="wrap">
        <div className="shopHead">
          <div>
            <h2>Cửa hàng</h2>
            <p>Chọn theo dòng sản phẩm, tìm theo tên hoặc sắp xếp theo giá. Bấm vào ảnh để xem chi tiết.</p>
          </div>
          <p className="note">Cửa hàng mẫu: tên, sản phẩm và giá chỉ để minh họa.</p>
        </div>
        <div className="tools">
          <div className="chips" role="group" aria-label="Lọc theo loại">
            {CATEGORIES.map((c) => (
              <button key={c} className="chip" aria-pressed={c === filters.category} onClick={() => set({ category: c })}>{c}</button>
            ))}
          </div>
          <input className="field" id="q" type="search" placeholder="Tìm sản phẩm" aria-label="Tìm sản phẩm"
            value={filters.q} onChange={(e) => set({ q: e.target.value })} />
          <select className="field" id="sort" aria-label="Sắp xếp" value={filters.sort} onChange={(e) => set({ sort: e.target.value })}>
            <option value="featured">Nổi bật</option>
            <option value="price_asc">Giá tăng dần</option>
            <option value="price_desc">Giá giảm dần</option>
          </select>
        </div>
        <div className="grid">
          {error && <p className="empty">{error}</p>}
          {!error && list?.length === 0 && <p className="empty">Không tìm thấy sản phẩm nào khớp với “{query}”.</p>}
          {list?.map((p) => <ProductCard key={p.id} p={p} reduced={reduced} onOpen={onOpen} onAdd={onAdd} />)}
        </div>
      </div>
    </section>
  );
}
