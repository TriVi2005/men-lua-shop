# Men Lửa, cửa hàng gốm mẫu

Trang bán hàng có hiệu ứng 3D khi cuộn, kèm backend thật: sản phẩm và đơn hàng lưu trong PostgreSQL.

- **Frontend**: một file HTML/CSS/JS thuần + Three.js (`public/index.html`), do Express phục vụ luôn
- **Backend**: Node.js + Express 5, REST API, chia theo route → controller → service
- **Database**: PostgreSQL
- **Test**: `node:test` + Supertest

Tên cửa hàng, sản phẩm, giá và thông tin liên hệ đều là dữ liệu mẫu.

## Cấu trúc

```
men-lua-shop/
├── public/index.html          # Toàn bộ giao diện, gọi API bằng fetch
├── public/images/             # Ảnh sản phẩm, đặt tên theo id (bat-ran.jpg...)
├── scripts/create-db.js       # Tạo database, không cần psql
├── src/
│   ├── index.js               # Khởi động server
│   ├── app.js                 # Gắn route, phục vụ public/, xử lý lỗi
│   ├── db.js                  # Kết nối PostgreSQL, tạo bảng, thêm sản phẩm mẫu
│   ├── httpError.js           # Lỗi có kèm mã HTTP
│   ├── data/products.js       # Sản phẩm mẫu
│   ├── routes/                # URL nào gọi controller nào
│   ├── controllers/           # Đọc request, gọi service, trả response
│   └── services/              # Nghiệp vụ + SQL (tính tiền, trừ kho, transaction)
└── test/                      # Test API
```

Mỗi tầng chỉ làm một việc: **route** khai báo đường dẫn, **controller** lo phần HTTP, **service** lo nghiệp vụ và không biết gì về `req`/`res`. Nhờ vậy có thể test hoặc tái sử dụng service mà không cần chạy server.

## Chạy dự án

Cần có Node.js 20 trở lên và PostgreSQL đang chạy.

```powershell
cd C:\Users\Admin\Downloads\men-lua-shop
copy .env.example .env     # lần đầu; sửa mật khẩu trong DATABASE_URL nếu khác "postgres"
npm install                # lần đầu
npm run db:create          # lần đầu: tạo database men_lua
npm run dev                # mở http://localhost:4100
```

Bảng và sản phẩm mẫu được tạo tự động khi server khởi động. Cửa hàng dùng cổng 4100 để chạy cùng lúc được với dự án todo (cổng 4000).

## Chạy test

```powershell
npm test
```

Test tạo hai sản phẩm riêng để thử đặt hàng, và xoá chúng khi chạy xong, nên tồn kho của sản phẩm thật không bị ảnh hưởng.

## Ảnh sản phẩm

- Mỗi sản phẩm có cột `image` (ví dụ `/images/bat-ran.jpg`). Express phục vụ file trong `public/`, nên đường dẫn này mở được trực tiếp.
- Nếu ảnh lỗi hoặc sản phẩm chưa có ảnh, trang tự vẽ hình SVG từ `shape` và `pattern` thay vào.
- Sửa tên, giá, ảnh trong `src/data/products.js` rồi khởi động lại server là database tự cập nhật (`ON CONFLICT ... DO UPDATE`). Riêng `stock` không bị ghi đè, vì tồn kho đã thay đổi theo đơn hàng thật.
- Ảnh hiện tại lấy từ các cửa hàng gốm trên mạng, chỉ để minh họa cho dự án học tập. Bản quyền thuộc các cửa hàng có logo trên ảnh. Muốn đưa dự án lên công khai thì nên thay bằng ảnh tự chụp hoặc ảnh có giấy phép miễn phí (Unsplash, Pexels).

## REST API

| Method | URL | Kết quả |
|--------|-----|---------|
| GET | `/api/products?category=Bát&q=sen&sort=price_asc` | Danh sách sản phẩm. Mọi tham số đều không bắt buộc. `sort`: `featured`, `price_asc`, `price_desc` |
| GET | `/api/products/:id` | Một sản phẩm, hoặc 404 |
| GET | `/api/shipping` | `{ freeShipFrom, shippingFee }` |
| POST | `/api/orders` | 201 + đơn hàng vừa tạo |
| GET | `/api/orders/:code?phone=0912345678` | Đơn hàng, chỉ trả về khi đúng cả mã đơn và số điện thoại |

Body của `POST /api/orders`:

```json
{
  "customer": { "name": "Nguyễn Văn A", "phone": "0912345678", "address": "12 đường Lò Gốm", "note": "" },
  "paymentMethod": "cod",
  "items": [{ "productId": "bat-sen", "quantity": 2 }]
}
```

Lỗi trả về dạng `{ "error": "..." }`: 400 khi dữ liệu sai, 404 khi không tìm thấy, 409 khi không đủ hàng, 500 khi lỗi server.

## Các điểm nghiệp vụ trong `orders.service.js`

- **Không tin giá từ trình duyệt.** Client chỉ gửi mã sản phẩm và số lượng, server lấy giá trong database rồi tự tính tiền và phí ship.
- **Transaction.** Kiểm tra kho, tạo đơn, lưu từng món và trừ kho đều nằm trong một `BEGIN ... COMMIT`. Nếu một món thiếu hàng thì `ROLLBACK`, không món nào bị trừ.
- **Khoá dòng (`SELECT ... FOR UPDATE`).** Khi hai người cùng mua món cuối cùng, người thứ hai phải đợi người thứ nhất xong, rồi mới thấy kho đã hết. Nhờ vậy không bán quá số lượng.
- **Lưu tên và giá lúc mua** trong `order_items`, để sau này đổi giá sản phẩm thì đơn cũ vẫn đúng.
- **Tra cứu đơn cần cả số điện thoại**, để người khác đoán được mã đơn cũng không xem được địa chỉ của khách.
