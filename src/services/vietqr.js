// Tạo nội dung mã VietQR: khách quét bằng ứng dụng ngân hàng là có sẵn số tài khoản, số tiền và nội dung.
// Tự tạo theo chuẩn EMVCo của NAPAS thay vì gọi dịch vụ ngoài, nên không gửi thông tin đơn hàng cho bên thứ ba.

// Mỗi trường gồm: mã trường (2 chữ số), độ dài (2 chữ số), giá trị. Một giá trị có thể chứa các trường con.
const field = (id, value) => id + String(value.length).padStart(2, '0') + value;

// CRC-16/CCITT-FALSE: ứng dụng ngân hàng dùng để phát hiện mã bị đọc sai.
function crc16(text) {
  let crc = 0xffff;
  for (const byte of Buffer.from(text)) {
    crc ^= byte << 8;
    for (let i = 0; i < 8; i++) crc = (crc & 0x8000 ? (crc << 1) ^ 0x1021 : crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

// bin: mã ngân hàng 6 chữ số. content: nội dung chuyển khoản, không dấu, tối đa 25 ký tự.
// Trả về null nếu thiếu hoặc sai mã ngân hàng hay số tài khoản: thà không có QR còn hơn QR sai.
export function vietQr({ bin, account, amount, content }) {
  if (!/^\d{6}$/.test(bin ?? '') || !/^[A-Za-z0-9]{1,19}$/.test(account ?? '')) return null;
  const receiver = field('00', bin) + field('01', account);
  const body =
    field('00', '01') + // phiên bản
    field('01', '12') + // mã dùng một lần, có sẵn số tiền
    field('38', field('00', 'A000000727') + field('01', receiver) + field('02', 'QRIBFTTA')) + // NAPAS, chuyển tới tài khoản
    field('53', '704') + // tiền tệ: VND
    field('54', String(amount)) +
    field('58', 'VN') +
    field('62', field('08', content)) +
    '6304'; // trường CRC, tính trên toàn bộ phần phía trước, gồm cả "6304"
  return body + crc16(body);
}
