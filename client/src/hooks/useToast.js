import { useEffect, useRef, useState } from 'react';

// Dòng thông báo nhỏ hiện 1,8 giây ở cuối màn hình.
export function useToast() {
  const [message, setMessage] = useState('');
  const [visible, setVisible] = useState(false);
  const timer = useRef();

  useEffect(() => () => clearTimeout(timer.current), []);

  function show(text) {
    setMessage(text);
    setVisible(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setVisible(false), 1800);
  }

  return { message, visible, show };
}
