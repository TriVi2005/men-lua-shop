# Men Lửa: cửa hàng gốm có phòng trưng bày 3D

Trang bán hàng mẫu cho một xưởng gốm (không có thật). Khi cuộn trang, camera bay qua phòng trưng bày gốm 3D. Bên dưới là cửa hàng chạy thật: lọc, tìm kiếm, giỏ hàng, đặt hàng và gửi email xác nhận. Dữ liệu lưu trong PostgreSQL qua REST API.

[English](README.md)

## Công nghệ

| Phần | Công cụ |
|---|---|
| Frontend | React 19, Vite, Three.js (r128), CSS thuần |
| Backend | Node.js, Express 5, REST API (route → controller → service) |
| Database | PostgreSQL (`pg`), transaction và khóa dòng |
| Email | Nodemailer: hộp thư thử nghiệm Ethereal hoặc máy chủ SMTP bất kỳ |
| Test | `node:test` + Supertest (38 test) |
| DevOps | Docker build nhiều bước, Docker Compose |

## Chạy dự án

Cần Node.js 20 trở lên và PostgreSQL đang chạy.

```powershell
copy .env.example .env     # lần đầu; sửa mật khẩu trong DATABASE_URL nếu khác "postgres"
npm install                # lần đầu; tự cài luôn thư viện của client
npm run db:create          # lần đầu: tạo database men_lua
npm run build              # build giao diện React vào client/dist (chạy lại sau mỗi lần sửa giao diện)
npm run dev                # mở http://localhost:4100
```

Muốn quản lý đơn hàng, chạy `npm run admin:create` để đặt tên đăng nhập và mật khẩu, rồi mở http://localhost:4100/admin. Chạy lại lệnh này để đổi mật khẩu.

Khi sửa giao diện, mở thêm một terminal và chạy `npm run dev:client`, rồi xem ở http://localhost:5173 (trang quản trị ở `/admin.html`). Trang tự cập nhật ngay khi lưu file, không cần build lại.

Muốn hiện tài khoản ngân hàng của mình khi khách chọn chuyển khoản, điền `BANK_NAME`, `BANK_BIN` (mã ngân hàng 6 số, để tạo mã QR), `BANK_ACCOUNT`, `BANK_HOLDER` trong `.env`. Mã của các ngân hàng phổ biến có trong `.env.example`. Trang không tự biết tiền đã về: hãy xem tài khoản ngân hàng, rồi xác nhận đơn ở `/admin`. Để trống thì trang hiện tài khoản mẫu kèm cảnh báo đừng chuyển tiền.

Chạy bằng Docker (cần cài Docker Desktop): `docker compose up --build`, rồi mở http://localhost:4100. Tạo người quản trị: `docker compose exec app npm run admin:create`.

Đưa lên mạng bằng Render: file `render.yaml` mô tả sẵn trang web và database. Trong Render chọn **New → Blueprint**, chọn repo này, rồi nhập tên đăng nhập và mật khẩu quản trị khi được hỏi. Sau đó mỗi lần `main` có code mới và CI xanh thì Render tự cập nhật trang. Gói miễn phí có giới hạn: trang ngủ sau 15 phút không có người xem, database hết hạn sau 30 ngày, và không gửi được email.

Chạy test: `npm test`.

## Cấu trúc

```
men-lua-shop/
├── client/src/                Giao diện React
│   ├── App.jsx                Giữ dữ liệu chung: sản phẩm, giỏ hàng, bộ lọc, hộp thoại đang mở
│   ├── admin/                 Trang quản trị đơn hàng (trang riêng: admin.html)
│   ├── components/            Từng phần của trang, mỗi file một component
│   ├── hooks/                 useCart (giỏ hàng), useMotion (bật/tắt hiệu ứng), useToast (thông báo)
│   ├── api.js                 Các hàm gọi API
│   └── world/createWorld.js   Cảnh 3D viết bằng Three.js thuần
├── src/                       Server Express
│   ├── app.js                 createApp(): middleware, route, xử lý lỗi
│   ├── middleware/rateLimit.js   Giới hạn số request
│   ├── middleware/requireAdmin.js  Chặn request chưa đăng nhập
│   ├── routes/ → controllers/ → services/
│   ├── services/auth.service.js  Đăng nhập, phiên làm việc
│   ├── services/adminOrders.service.js  Danh sách đơn, đổi trạng thái
│   ├── services/mail.service.js  Gửi email xác nhận
│   ├── services/payment.service.js  Thông tin chuyển khoản
│   ├── services/vietqr.js     Tạo nội dung mã VietQR
│   └── db.js                  Tạo bảng, nâng cấp bảng, thêm sản phẩm mẫu
├── test/                      Test API
└── Dockerfile, docker-compose.yml
```

Mỗi tầng ở backend chỉ làm một việc:
- **route** khai báo đường dẫn
- **controller** lo phần HTTP
- **service** lo nghiệp vụ và không biết gì về `req`/`res`

## Quyết định thiết kế

**Backend, trong `orders.service.js`**
- **Không tin giá từ trình duyệt.** Client chỉ gửi mã sản phẩm và số lượng; server lấy giá trong database rồi tự tính tiền.
- **Transaction.** Kiểm tra kho, tạo đơn, lưu từng món và trừ kho nằm trong một `BEGIN ... COMMIT`. Một món thiếu hàng là `ROLLBACK` toàn bộ.
- **`SELECT ... FOR UPDATE`** khóa các dòng sản phẩm. Hai người cùng mua món cuối thì người sau phải đợi người trước xong, nên không bán quá số hàng. Khóa theo thứ tự id để tránh deadlock.
- **Lưu tên và giá lúc mua** trong `order_items`, để đổi giá sau này không làm sai đơn cũ.
- **Tra cứu đơn cần cả số điện thoại**, để đoán được mã đơn cũng không xem được địa chỉ khách.

**Mã VietQR, trong `vietqr.js`**
- Tự tạo theo chuẩn EMVCo của NAPAS: mỗi trường gồm mã, độ dài và giá trị, cuối cùng là mã kiểm tra CRC-16.
- Không gọi dịch vụ tạo QR bên ngoài, nên thông tin đơn hàng không gửi cho bên thứ ba và không phụ thuộc mạng.
- Thông tin ngân hàng sai định dạng thì không tạo mã: thà không có QR còn hơn QR sai.
- Đơn đã xác nhận thì không hiện tài khoản nữa, để khách không chuyển tiền lần hai.

**Giới hạn request, trong `middleware/rateLimit.js`**
- Mỗi IP có một bộ đếm, tự đặt lại sau mỗi khoảng thời gian (thuật toán "fixed window").
- Đặt hàng (10 lần mỗi 15 phút), tra cứu đơn (20 lần) và đăng nhập quản trị (10 lần) đếm riêng, để khách xem đơn nhiều lần vẫn đặt hàng được.
- Vượt giới hạn thì trả `429 Too Many Requests` kèm header `Retry-After`.
- Bộ đếm nằm trong bộ nhớ nên chỉ đúng khi chạy một server. Chạy nhiều server thì cần bộ đếm chung, ví dụ Redis.

**Quản trị, trong `auth.service.js` và `adminOrders.service.js`**
- Mật khẩu băm bằng **scrypt** kèm salt ngẫu nhiên. scrypt cố ý chạy chậm để khó dò.
- Phiên đăng nhập là một token ngẫu nhiên trong cookie `HttpOnly` (JavaScript không đọc được) và `SameSite=Strict` (trang khác không gửi kèm được, chống CSRF). Database chỉ lưu bản băm của token.
- Chọn phiên lưu trong database thay vì JWT để đăng xuất và đổi mật khẩu có hiệu lực ngay.
- Trạng thái đơn chỉ đi theo thứ tự `pending → confirmed → shipping → completed`; đơn chưa hoàn thành thì hủy được.
- Hủy đơn cộng lại kho trong cùng transaction và **khóa dòng đơn hàng**, nên hai người cùng bấm hủy thì kho chỉ được cộng một lần.

**Email xác nhận**
- Gửi **sau khi** đã trả kết quả cho khách: khách không phải chờ, và mail lỗi cũng không làm mất đơn đã lưu.
- Trong test, hàm gửi mail được thay bằng hàm giả qua `createApp({ notify })`. Kỹ thuật này gọi là dependency injection.

**React**
- `App` giữ dữ liệu dùng chung rồi truyền xuống component con qua props.
- Ô tìm kiếm đợi 250 ms sau phím cuối mới gọi API (debounce), và hủy request cũ bằng `AbortController`.
- Cảnh 3D thay đổi 60 lần mỗi giây nên không để React vẽ lại. React chỉ tạo cảnh khi component được gắn vào trang và gọi `dispose()` để dọn khi gỡ. StrictMode cố ý gắn rồi gỡ hai lần để kiểm tra việc dọn dẹp này.

**Docker**
- Build hai bước: bước 1 build React, bước 2 chỉ chứa server và thư viện cần cho production.
- Container chạy bằng user `node`, không chạy bằng root.
- Compose đợi PostgreSQL sẵn sàng (healthcheck) rồi mới khởi động app.

## REST API

| Method | URL | Kết quả |
|---|---|---|
| GET | `/api/products?category=Bát&q=men&sort=price_asc` | Danh sách sản phẩm. `sort`: `featured`, `price_asc`, `price_desc` |
| GET | `/api/products/:id` | Một sản phẩm, hoặc 404 |
| GET | `/api/shipping` | `{ freeShipFrom, shippingFee }` |
| POST | `/api/orders` | 201 + đơn hàng vừa tạo, kèm `emailQueued`: server có thử gửi email xác nhận không. Đơn chuyển khoản có thêm `bankTransfer` |
| GET | `/api/orders/:code?phone=0912345678` | Đơn hàng, chỉ khi đúng cả mã và số điện thoại |
| POST | `/api/admin/login` | Đăng nhập, body `{ "username", "password" }`. Đặt cookie phiên |
| POST | `/api/admin/logout` | Đăng xuất, trả 204 |
| GET | `/api/admin/me` | Người quản trị đang đăng nhập |
| GET | `/api/admin/orders?status=pending&page=1` | Mỗi trang 20 đơn, mới nhất trước, kèm số đơn của từng trạng thái |
| PATCH | `/api/admin/orders/:code` | Đổi trạng thái, body `{ "status": "confirmed" }` |

Mọi API `/api/admin` trừ login đều cần cookie phiên.

Lỗi trả về dạng `{ "error": "..." }`:

| Mã | Ý nghĩa |
|---|---|
| 400 | Dữ liệu sai |
| 401 | Chưa đăng nhập, hoặc sai tên hay mật khẩu |
| 404 | Không tìm thấy |
| 409 | Không đủ hàng, hoặc đơn không chuyển được sang trạng thái đó |
| 413 | Body lớn hơn 20 KB |
| 429 | Gọi quá nhiều lần |
| 500 | Lỗi server |

## Ảnh sản phẩm

- Ảnh đặt trong `public/images/`, tên file trùng mã sản phẩm (ví dụ `bat-ran.jpg`).
- Ảnh hiện tại lấy từ các cửa hàng gốm khác, có logo của họ, nên **không đưa lên git**.
- Thiếu ảnh thì trang tự vẽ hình SVG thay vào.
- Sửa tên, giá, ảnh trong `src/data/products.js` rồi khởi động lại server là database tự cập nhật, riêng tồn kho giữ nguyên.
