export const fmt = (n) => n.toLocaleString('vi-VN') + '₫';

export const fmtDate = (iso) => new Date(iso).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' });

// Tên hiển thị của trạng thái đơn, theo thứ tự xử lý.
export const ORDER_STATUS = {
  pending: 'Chờ xác nhận',
  confirmed: 'Đã xác nhận',
  shipping: 'Đang giao',
  completed: 'Hoàn thành',
  cancelled: 'Đã hủy',
};
export const orderStatus = (status) => ORDER_STATUS[status] ?? status;

export const stockText = (p) => (p.stock > 5 ? 'Còn hàng' : p.stock > 0 ? `Chỉ còn ${p.stock}` : 'Hết hàng');

export const CATEGORIES = ['Tất cả', 'Bình', 'Hũ', 'Bát', 'Chén'];
