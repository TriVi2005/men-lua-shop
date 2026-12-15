// Gửi email xác nhận đơn hàng qua SMTP bằng thư viện nodemailer.
//
// Chọn cách gửi bằng biến môi trường MAIL_TRANSPORT:
//   none      (mặc định) không gửi gì
//   ethereal  hộp thư thử nghiệm miễn phí của Ethereal: email không tới người nhận thật,
//             server in ra một đường link để xem email vừa gửi. Cần có mạng.
//   smtp      gửi thật qua máy chủ SMTP khai báo bằng SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS
import nodemailer from 'nodemailer';

const FROM = () => process.env.MAIL_FROM || '"Men Lửa" <no-reply@menlua.example>';
let transporter; // Promise, tạo một lần rồi dùng lại

// Server có đang bật gửi mail không. Giao diện dựa vào đây để không hứa gửi email khi mail đang tắt.
export const mailEnabled = () => ['smtp', 'ethereal'].includes(process.env.MAIL_TRANSPORT);

async function createTransporter() {
  const mode = process.env.MAIL_TRANSPORT || 'none';
  if (mode === 'smtp') {
    const port = Number(process.env.SMTP_PORT || 587);
    return nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: port === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });
  }
  if (mode === 'ethereal') {
    const account = await nodemailer.createTestAccount(); // gọi API của Ethereal để lấy tài khoản tạm
    return nodemailer.createTransport({
      host: account.smtp.host,
      port: account.smtp.port,
      secure: account.smtp.secure,
      auth: { user: account.user, pass: account.pass },
    });
  }
  return null;
}

function getTransporter() {
  transporter ??= createTransporter().catch((err) => {
    transporter = undefined; // lỗi mạng thì lần sau thử tạo lại
    throw err;
  });
  return transporter;
}

const money = (n) => n.toLocaleString('vi-VN') + '₫';
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function orderEmail(order) {
  const lines = order.items.map((i) => `${i.name} x ${i.quantity}: ${money(i.lineTotal)}`);
  const pay = order.paymentMethod === 'bank' ? 'Chuyển khoản' : 'Thanh toán khi nhận hàng';
  const b = order.bankTransfer;
  const bankLines = b ? [
    `Ngân hàng: ${b.bankName}`,
    `Số tài khoản: ${b.account}`,
    `Chủ tài khoản: ${b.holder}`,
    `Số tiền: ${money(b.amount)}`,
    `Nội dung: ${b.content}`,
    ...(b.sample ? ['Đây là tài khoản mẫu, vui lòng không chuyển tiền.'] : []),
  ] : [];
  const text = [
    `Chào ${order.customer.name},`,
    `Men Lửa đã nhận đơn ${order.code}.`,
    '',
    ...lines,
    `Phí giao hàng: ${order.shippingFee ? money(order.shippingFee) : 'Miễn phí'}`,
    `Tổng cộng: ${money(order.total)}`,
    `Thanh toán: ${pay}`,
    `Giao tới: ${order.customer.address}`,
    ...(b ? ['', 'Thông tin chuyển khoản:', ...bankLines] : []),
    '',
    `Tra cứu đơn bằng mã ${order.code} và số điện thoại đặt hàng.`,
  ].join('\n');
  // Tên, địa chỉ do khách nhập nên phải thoát ký tự HTML trước khi chèn vào email.
  const html = `<p>Chào ${esc(order.customer.name)},</p>
<p>Men Lửa đã nhận đơn <b>${esc(order.code)}</b>.</p>
<ul>${lines.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>
<p>Phí giao hàng: ${order.shippingFee ? money(order.shippingFee) : 'Miễn phí'}<br>
<b>Tổng cộng: ${money(order.total)}</b><br>
Thanh toán: ${pay}<br>
Giao tới: ${esc(order.customer.address)}</p>${b ? `
<p><b>Thông tin chuyển khoản</b><br>${bankLines.map(esc).join('<br>')}</p>` : ''}
<p>Tra cứu đơn bằng mã ${esc(order.code)} và số điện thoại đặt hàng.</p>`;
  return { subject: `Men Lửa: đã nhận đơn ${order.code}`, text, html };
}

// Gửi email xác nhận. Đơn không có email hoặc MAIL_TRANSPORT=none thì bỏ qua.
export async function sendOrderConfirmation(order) {
  if (!order.customer.email) return;
  const t = await getTransporter();
  if (!t) return;
  const info = await t.sendMail({ from: FROM(), to: order.customer.email, ...orderEmail(order) });
  const preview = nodemailer.getTestMessageUrl(info); // chỉ có giá trị khi dùng Ethereal
  if (preview) console.log(`Email xác nhận đơn ${order.code}: ${preview}`);
}
