// Thông tin để khách chuyển khoản, khai báo bằng BANK_NAME, BANK_ACCOUNT và BANK_HOLDER trong .env.
// Thiếu bất kỳ biến nào thì dùng dữ liệu mẫu, kèm sample: true để giao diện và email cảnh báo khách đừng chuyển tiền.
// Số tài khoản mẫu toàn số 0 để không trùng với tài khoản của người thật.
const SAMPLE = { bankName: 'Ngân hàng Mẫu', account: '0000000000', holder: 'XUONG GOM MEN LUA' };

// Trả về null nếu đơn không thanh toán bằng chuyển khoản.
export function bankTransferFor({ code, paymentMethod, total }) {
  if (paymentMethod !== 'bank') return null;
  const { BANK_NAME, BANK_ACCOUNT, BANK_HOLDER } = process.env;
  const configured = BANK_NAME && BANK_ACCOUNT && BANK_HOLDER;
  const info = configured ? { bankName: BANK_NAME, account: BANK_ACCOUNT, holder: BANK_HOLDER } : SAMPLE;
  // Nội dung chuyển khoản là mã đơn, để xưởng biết tiền của đơn nào.
  return { ...info, amount: total, content: code, sample: !configured };
}
