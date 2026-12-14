import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Khi chạy "npm run dev" trong client/, Vite phục vụ giao diện ở cổng 5173 và chuyển các request
// /api và /images sang server Express ở cổng 4100. Nhờ vậy trình duyệt chỉ thấy một địa chỉ, không cần CORS.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:4100',
      '/images': 'http://localhost:4100',
    },
  },
});
