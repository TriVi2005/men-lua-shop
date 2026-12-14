export const fmt = (n) => n.toLocaleString('vi-VN') + '₫';

export const stockText = (p) => (p.stock > 5 ? 'Còn hàng' : p.stock > 0 ? `Chỉ còn ${p.stock}` : 'Hết hàng');

export const CATEGORIES = ['Tất cả', 'Bình', 'Hũ', 'Bát', 'Chén'];
