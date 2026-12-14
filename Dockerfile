# Build theo hai bước (multi-stage): bước 1 build giao diện React, bước 2 chỉ chứa những gì cần để chạy.
# Image cuối không có Vite, React DevTools hay mã nguồn client, nên nhẹ hơn nhiều.

# ---- Bước 1: build giao diện ----
FROM node:24-alpine AS client
WORKDIR /app/client
# Chép package*.json trước rồi mới cài: Docker lưu cache bước này, sửa code không phải cài lại thư viện.
COPY client/package.json client/package-lock.json ./
RUN npm ci
COPY client/ ./
RUN npm run build

# ---- Bước 2: server chạy thật ----
FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
# --omit=dev: không cài nodemon, supertest. --ignore-scripts: bỏ postinstall vì client đã build ở bước 1.
RUN npm ci --omit=dev --ignore-scripts
COPY src ./src
COPY scripts ./scripts
COPY public ./public
COPY --from=client /app/client/dist ./client/dist

# Không chạy bằng root, để nếu ứng dụng bị khai thác thì kẻ tấn công cũng có ít quyền nhất.
USER node
EXPOSE 4100
CMD ["node", "src/index.js"]
