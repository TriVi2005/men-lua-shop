import { useEffect, useState } from 'react';
import { adminOrders, adminSetStatus } from '../api.js';
import { ORDER_STATUS } from '../lib/format.js';
import { OrderCard } from './OrderCard.jsx';

// Danh sách đơn, lọc theo trạng thái và chia trang. Server quyết định đơn nào được chuyển sang trạng thái nào.
export function OrdersPage({ onExpired }) {
  const [view, setView] = useState({ status: '', page: 1 });
  const [reload, setReload] = useState(0);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(''); // mã đơn đang được cập nhật

  useEffect(() => {
    const ctrl = new AbortController(); // đổi bộ lọc nhanh: hủy request cũ để kết quả cũ không đè kết quả mới
    const params = { page: view.page };
    if (view.status) params.status = view.status;
    adminOrders(params, ctrl.signal)
      .then((result) => {
        // Đơn cuối của trang cuối vừa chuyển sang trạng thái khác: lùi về trang còn dữ liệu.
        if (view.page > result.pages) return setView({ ...view, page: result.pages });
        setData(result);
        setError('');
      })
      .catch((err) => {
        if (err.name === 'AbortError') return;
        if (err.status === 401) onExpired();
        else setError(err.message);
      });
    return () => ctrl.abort();
  }, [view, reload, onExpired]);

  async function changeStatus(order, status) {
    if (status === 'cancelled' && !confirm(`Hủy đơn ${order.code}? Hàng sẽ được trả về kho và không khôi phục được đơn.`)) return;
    setBusy(order.code);
    setMessage('');
    try {
      await adminSetStatus(order.code, status);
      setMessage(`Đơn ${order.code}: ${ORDER_STATUS[status]}.`);
    } catch (err) {
      if (err.status === 401) return onExpired();
      setMessage(err.message);
    } finally {
      setBusy('');
    }
    setReload((n) => n + 1); // kể cả khi lỗi: có thể người khác vừa đổi đơn này
  }

  const tabs = [['', 'Tất cả'], ...Object.entries(ORDER_STATUS)];
  const countOf = (status) => status ? data.counts[status] : Object.values(data.counts).reduce((a, b) => a + b, 0);

  return (
    <main>
      <div className="tools">
        <div className="chips" role="group" aria-label="Lọc theo trạng thái">
          {tabs.map(([status, label]) => (
            <button key={status} className="chip" aria-pressed={view.status === status} onClick={() => setView({ status, page: 1 })}>
              {label}{data && ` (${countOf(status)})`}
            </button>
          ))}
        </div>
        <button className="chip" onClick={() => setReload((n) => n + 1)}>Tải lại</button>
      </div>

      <p className="admMsg" role="status">{message}</p>
      {error && <p className="err" role="alert">{error}</p>}
      {!data && !error && <p className="empty">Đang tải đơn hàng...</p>}
      {data?.orders.length === 0 && <p className="empty">Không có đơn nào ở mục này.</p>}
      <div className="admList">
        {data?.orders.map((o) => <OrderCard key={o.code} order={o} busy={busy === o.code} onStatus={changeStatus} />)}
      </div>

      {data?.pages > 1 && (
        <nav className="admPages" aria-label="Chuyển trang">
          <button className="chip" disabled={data.page <= 1} onClick={() => setView({ ...view, page: data.page - 1 })}>Trang trước</button>
          <span>Trang {data.page} / {data.pages}</span>
          <button className="chip" disabled={data.page >= data.pages} onClick={() => setView({ ...view, page: data.page + 1 })}>Trang sau</button>
        </nav>
      )}
    </main>
  );
}
