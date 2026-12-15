import { useState } from 'react';
import { adminLogin } from '../api.js';

export function LoginForm({ notice, onLogin }) {
  const [form, setForm] = useState({ username: '', password: '' });
  const [error, setError] = useState(notice);
  const [sending, setSending] = useState(false);

  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setError('');
    setSending(true);
    try {
      onLogin((await adminLogin(form)).username);
    } catch (err) {
      setError(err.message);
      setSending(false);
    }
  }

  return (
    <main className="admLogin">
      <h1>Quản trị Men Lửa</h1>
      <form className="co" onSubmit={submit}>
        <label>Tên đăng nhập<input className="field" name="username" autoComplete="username" autoCapitalize="none" spellCheck="false" value={form.username} onChange={change} required /></label>
        <label>Mật khẩu<input className="field" name="password" type="password" autoComplete="current-password" value={form.password} onChange={change} required /></label>
        <p className="err" role="alert">{error}</p>
        <button className="btn pri" type="submit" disabled={sending}>{sending ? 'Đang đăng nhập...' : 'Đăng nhập'}</button>
      </form>
      <a href="/">Về cửa hàng</a>
    </main>
  );
}
