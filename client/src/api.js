// Mọi lời gọi tới server Express đều đi qua file này.
export const NO_SERVER = 'Không kết nối được server. Hãy chạy "npm run dev" trong thư mục men-lua-shop.';

export async function api(path, options) {
  let res;
  try {
    res = await fetch(path, options);
  } catch (err) {
    if (err.name === 'AbortError') throw err; // request bị hủy có chủ đích, không phải lỗi mạng
    throw new Error(NO_SERVER);
  }
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(body?.error || (res.status >= 500 ? NO_SERVER : `Lỗi ${res.status}`));
  return body;
}

export const getProducts = (params = {}, signal) => api('/api/products?' + new URLSearchParams(params), { signal });
export const getShipping = () => api('/api/shipping');

export const getOrder = (code, phone) => api(`/api/orders/${encodeURIComponent(code)}?` + new URLSearchParams({ phone }));

// Chỉ gửi mã sản phẩm và số lượng. Giá do server tự lấy trong database.
export const createOrder = (order) =>
  api('/api/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(order),
  });
