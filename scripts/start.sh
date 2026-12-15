#!/bin/sh
# Lệnh khởi động khi chạy trên máy chủ không có terminal (Render gói miễn phí).
# Có ADMIN_USERNAME và ADMIN_PASSWORD thì tạo người quản trị, hoặc cập nhật mật khẩu, rồi mới chạy server.
if [ -n "$ADMIN_USERNAME" ] && [ -n "$ADMIN_PASSWORD" ]; then
  node scripts/create-admin.js
fi
unset ADMIN_PASSWORD # server không cần mật khẩu gốc
exec node src/index.js
