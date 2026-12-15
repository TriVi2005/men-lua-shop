// Thông tin để khách chuyển khoản, khai báo bằng BANK_NAME, BANK_BIN, BANK_ACCOUNT và BANK_HOLDER trong .env.
// Thiếu tên ngân hàng, số tài khoản hoặc chủ tài khoản thì dùng dữ liệu mẫu, kèm sample: true để giao diện và email
// cảnh báo khách đừng chuyển tiền. Mã ngân hàng và số tài khoản mẫu toàn số 0: không có ngân hàng nào dùng mã 000000,
// nên mã QR mẫu quét được nhưng không chuyển tiền cho ai được.
import { vietQr } from './vietqr.js';

const SAMPLE = { bankName: 'Ngân hàng Mẫu', bin: '000000', account: '0000000000', holder: 'XUONG GOM MEN LUA' };

// Trả về null nếu đơn không thanh toán bằng chuyển khoản.
// qr là nội dung mã VietQR; là null nếu chưa khai báo BANK_BIN, khi đó khách tự nhập theo phần chữ.
export function bankTransferFor({ code, paymentMethod, total }) {
  if (paymentMethod !== 'bank') return null;
  const { BANK_NAME, BANK_BIN, BANK_ACCOUNT, BANK_HOLDER } = process.env;
  const configured = BANK_NAME && BANK_ACCOUNT && BANK_HOLDER;
  const { bin, ...info } = configured
    ? { bankName: BANK_NAME, bin: BANK_BIN, account: BANK_ACCOUNT.replace(/\s/g, ''), holder: BANK_HOLDER }
    : SAMPLE;
  // Nội dung chuyển khoản là mã đơn, để xưởng biết tiền của đơn nào.
  return {
    ...info,
    amount: total,
    content: code,
    qr: vietQr({ bin, account: info.account, amount: total, content: code }),
    sample: !configured,
  };
}
