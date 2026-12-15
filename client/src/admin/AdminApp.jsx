import { useCallback, useEffect, useState } from 'react';
import { adminLogout, adminMe } from '../api.js';
import { LoginForm } from './LoginForm.jsx';
import { OrdersPage } from './OrdersPage.jsx';

// Trang quản trị, tách riêng khỏi cửa hàng (xem admin.html) nên không phải tải Three.js.
export function AdminApp() {
  // undefined: đang hỏi server; null: chưa đăng nhập; chuỗi: tên người quản trị.
  // Cookie phiên là httpOnly, JavaScript không đọc được, nên phải hỏi server.
  const [username, setUsername] = useState(undefined);
  const [error, setError] = useState('');

  useEffect(() => {
    adminMe()
      .then((me) => setUsername(me.username))
      .catch((err) => {
        setUsername(null);
        if (err.status !== 401) setError(err.message); // 401 chỉ là chưa đăng nhập
      });
  }, []);

  const onExpired = useCallback(() => {
    setUsername(null);
    setError('Phiên đăng nhập đã hết hạn, hãy đăng nhập lại.');
  }, []);

  async function logout() {
    try {
      await adminLogout();
    } catch (err) {
      if (err.status !== 401) return setError(err.message); // còn đăng nhập thật thì không được báo là đã thoát
    }
    setError('');
    setUsername(null);
  }

  if (username === undefined) return <p className="empty" role="status">Đang tải...</p>;
  if (!username) return <LoginForm notice={error} onLogin={(name) => { setError(''); setUsername(name); }} />;

  return (
    <div className="adm">
      <div className="admHead">
        <h1>Đơn hàng</h1>
        <span>{username}</span>
        <button className="chip" onClick={logout}>Đăng xuất</button>
      </div>
      <p className="err" role="alert">{error}</p>
      <OrdersPage onExpired={onExpired} />
    </div>
  );
}
