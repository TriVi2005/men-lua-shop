import { useEffect, useRef } from 'react';

// Hộp thoại dùng thẻ <dialog> có sẵn của trình duyệt: tự khóa nền phía sau, Esc để đóng, giữ focus bên trong.
// Nội dung chỉ được dựng khi mở, nên mỗi lần mở lại là một form mới.
export function Modal({ open, onClose, label, children }) {
  const ref = useRef(null);

  useEffect(() => {
    const dialog = ref.current;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-label={label}
      onClose={onClose} // chạy khi bấm Esc hoặc khi gọi dialog.close()
      onClick={(e) => {
        if (e.target === ref.current) ref.current.close(); // bấm ra vùng tối bên ngoài
      }}
    >
      {open && children}
    </dialog>
  );
}
