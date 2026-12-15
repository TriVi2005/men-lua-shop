export const fmt = (n) => n.toLocaleString('vi-VN') + '₫';

export const fmtDate = (iso) => new Date(iso).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' });

// Tên hiển thị của trạng thái đơn. Hiện server mới chỉ có 'pending'.
const STATUS = { pending: 'Chờ xác nhận' };
export const orderStatus = (status) => STATUS[status] ?? status;

export const stockText = (p) => (p.stock > 5 ? 'Còn hàng' : p.stock > 0 ? `Chỉ còn ${p.stock}` : 'Hết hàng');

export const CATEGORIES = ['Tất cả', 'Bình', 'Hũ', 'Bát', 'Chén'];
