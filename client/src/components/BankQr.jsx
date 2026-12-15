import { useMemo } from 'react';
import qrcode from 'qrcode-generator';

const MARGIN = 4; // viền trắng 4 ô quanh mã, chuẩn QR yêu cầu để máy quét nhận ra

// Vẽ mã QR từ nội dung VietQR do server tạo. Luôn là ô đen trên nền trắng, kể cả ở giao diện tối, để quét được.
export function BankQr({ value, code }) {
  const { path, size } = useMemo(() => {
    const qr = qrcode(0, 'M'); // 0: tự chọn cỡ nhỏ nhất đủ chứa; M: vẫn đọc được khi hỏng khoảng 15%
    qr.addData(value);
    qr.make();
    const n = qr.getModuleCount();
    let d = '';
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) if (qr.isDark(y, x)) d += `M${x + MARGIN} ${y + MARGIN}h1v1h-1z`;
    }
    return { path: d, size: n + MARGIN * 2 };
  }, [value]);

  // Mua bằng điện thoại thì không quét được màn hình của chính mình: lưu ảnh rồi chọn ảnh trong ứng dụng ngân hàng.
  function save() {
    const scale = 12;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size * scale;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.scale(scale, scale);
    ctx.fillStyle = '#000';
    ctx.fill(new Path2D(path));
    const link = document.createElement('a');
    link.download = `men-lua-${code}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  }

  return (
    <div className="qr">
      <svg viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`Mã VietQR để chuyển khoản cho đơn ${code}`} shapeRendering="crispEdges">
        <path fill="#fff" d={`M0 0h${size}v${size}H0z`} />
        <path fill="#000" d={path} />
      </svg>
      <button type="button" className="copy-btn" onClick={save}>Lưu ảnh QR</button>
    </div>
  );
}
