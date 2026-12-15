import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getProducts, getShipping } from './api.js';
import { useCart } from './hooks/useCart.js';
import { useMotion } from './hooks/useMotion.js';
import { useToast } from './hooks/useToast.js';
import { Header } from './components/Header.jsx';
import { World3D } from './components/World3D.jsx';
import { Story } from './components/Story.jsx';
import { Gallery } from './components/Gallery.jsx';
import { Shop } from './components/Shop.jsx';
import { ShipBand, Footer } from './components/InfoSections.jsx';
import { CartDrawer } from './components/CartDrawer.jsx';
import { ProductDetail } from './components/ProductDetail.jsx';
import { Checkout } from './components/Checkout.jsx';
import { OrderLookup } from './components/OrderLookup.jsx';

export default function App() {
  const [reduced, toggleMotion] = useMotion();
  const toast = useToast();

  // Toàn bộ sản phẩm (thứ tự "nổi bật"): dùng cho giỏ hàng, hộp chi tiết và vòng trưng bày 3D.
  // Danh sách trong phần Cửa hàng thì Shop tự gọi API theo bộ lọc.
  const [products, setProducts] = useState([]);
  const [loadError, setLoadError] = useState('');
  const [rules, setRules] = useState({ freeShipFrom: 1_000_000, shippingFee: 30_000 });
  const byId = useMemo(() => Object.fromEntries(products.map((p) => [p.id, p])), [products]);
  const cart = useCart(byId, rules);

  const [filters, setFilters] = useState({ category: 'Tất cả', q: '', sort: 'featured' });
  const [detailId, setDetailId] = useState(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [lookupOpen, setLookupOpen] = useState(false);
  const [frontId, setFrontId] = useState(null);
  const [bump, setBump] = useState(0);

  const loadProducts = useCallback(async () => {
    try {
      setProducts(await getProducts());
      setLoadError('');
    } catch (err) {
      setLoadError(err.message);
    }
  }, []);

  useEffect(() => {
    getShipping().then(setRules).catch(() => {}).finally(loadProducts);
  }, [loadProducts]);

  // Các phần trang mà cảnh 3D cần biết vị trí. useMemo để World3D không bị tạo lại mỗi lần App vẽ lại.
  const storyRef = useRef(null), galleryRef = useRef(null), stickRef = useRef(null), shopRef = useRef(null);
  const sections = useMemo(() => ({ story: storyRef, gallery: galleryRef, stick: stickRef, shop: shopRef }), []);
  const world = useRef(null);

  function addToCart(id, n = 1) {
    const p = byId[id];
    if (!p) return;
    if (cart.add(id, n) === 0) return toast.show(`${p.name} chỉ còn ${p.stock} chiếc`);
    toast.show(`Đã thêm ${p.name} vào giỏ`);
    setBump((b) => b + 1);
  }

  function pickCategory(category) {
    setFilters({ category, q: '', sort: filters.sort });
    shopRef.current.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
  }

  const closeCart = useCallback(() => setCartOpen(false), []);

  return (
    <>
      <Header reduced={reduced} onToggleMotion={toggleMotion} count={cart.count} bump={bump}
        onOpenCart={() => setCartOpen(true)} onLookup={() => setLookupOpen(true)} />
      <World3D sections={sections} products={products} reduced={reduced} onFront={setFrontId} control={world} />

      <main id="top">
        <Story ref={storyRef} onCategory={pickCategory} />
        <Gallery
          ref={galleryRef}
          stickRef={stickRef}
          product={byId[frontId]}
          error={loadError}
          onPrev={() => world.current?.prev()}
          onNext={() => world.current?.next()}
          onOpen={setDetailId}
          onAdd={addToCart}
        />
        <Shop
          ref={shopRef}
          filters={filters}
          onFilters={setFilters}
          reloadKey={products}
          reduced={reduced}
          onOpen={setDetailId}
          onAdd={addToCart}
        />
        <ShipBand rules={rules} />
      </main>
      <Footer onLookup={() => setLookupOpen(true)} />

      <CartDrawer
        open={cartOpen}
        onClose={closeCart}
        cart={cart}
        rules={rules}
        onLimit={(p) => toast.show(`${p.name} chỉ còn ${p.stock} chiếc`)}
        onCheckout={() => { setCartOpen(false); setCheckoutOpen(true); }}
      />
      <ProductDetail
        product={detailId ? byId[detailId] : null}
        maxQty={detailId ? cart.maxOf(detailId) : 0}
        onClose={() => setDetailId(null)}
        onAdd={addToCart}
      />
      <Checkout
        open={checkoutOpen}
        onClose={() => setCheckoutOpen(false)}
        cart={cart}
        onPlaced={() => { cart.clear(); loadProducts(); }}
        onFailed={loadProducts}
      />
      <OrderLookup open={lookupOpen} onClose={() => setLookupOpen(false)} />
      <div className={toast.visible ? 'toast on' : 'toast'} role="status">{toast.message}</div>
    </>
  );
}
