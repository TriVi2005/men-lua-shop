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
  if (!res.ok) {
    const err = new Error(body?.error || (res.status >= 500 ? NO_SERVER : `Lỗi ${res.status}`));
    err.status = res.status; // trang quản trị cần biết 401 để quay lại màn hình đăng nhập
    throw err;
  }
  return body;
}

export const getProducts = (params = {}, signal) => api('/api/products?' + new URLSearchParams(params), { signal });
export const getShipping = () => api('/api/shipping');

export const getOrder = (code, phone) => api(`/api/orders/${encodeURIComponent(code)}?` + new URLSearchParams({ phone }));

const send = (method, path, data) =>
  api(path, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });

// Chỉ gửi mã sản phẩm và số lượng. Giá do server tự lấy trong database.
export const createOrder = (order) => send('POST', '/api/orders', order);

// Trang quản trị. Trình duyệt tự gửi kèm cookie phiên đăng nhập.
export const adminMe = () => api('/api/admin/me');
export const adminLogin = (form) => send('POST', '/api/admin/login', form);
export const adminLogout = () => api('/api/admin/logout', { method: 'POST' });
export const adminOrders = (params, signal) => api('/api/admin/orders?' + new URLSearchParams(params), { signal });
export const adminSetStatus = (code, status) => send('PATCH', `/api/admin/orders/${encodeURIComponent(code)}`, { status });
