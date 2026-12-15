# Men Lửa: ceramics shop with a 3D scroll gallery

A full-stack e-commerce demo for a (fictional) Vietnamese pottery workshop. Scrolling flies a camera through a 3D gallery of pottery. Below it is a working shop: product filtering and search, cart, checkout and order confirmation emails, backed by a REST API and PostgreSQL.

[Tiếng Việt](README.vi.md)

![3D gallery hero](docs/hero.jpg)

| Product ring (desktop) | Mobile |
|---|---|
| ![Product ring](docs/gallery.jpg) | ![Mobile view](docs/mobile.jpg) |

## Tech stack

| Layer | Tools |
|---|---|
| Frontend | React 19, Vite, Three.js (r128), plain CSS |
| Backend | Node.js, Express 5, REST API (route → controller → service) |
| Database | PostgreSQL (`pg`), transactions and row locks |
| Email | Nodemailer: Ethereal test inbox or any SMTP server |
| Tests | `node:test` + Supertest (38 API and unit tests) |
| DevOps | Docker multi-stage build, Docker Compose |

## Features

- **3D scroll scene**: pottery is generated from 2D profiles (`LatheGeometry`) with procedurally painted glazes. The camera follows the scroll position, and the product ring can be rotated by scrolling, dragging or arrow keys. There is a reduced-motion toggle, which defaults to the OS setting.
- **Shop**: filter by category, search by name and sort by price. Filtering is done by the server. The search input is debounced, and stale requests are cancelled with `AbortController`.
- **Cart and checkout**: the cart is stored in `localStorage` and capped by live stock. Checkout uses client-side validation, which the server repeats.
- **Order lookup**: customers check an order with its code and phone number.
- **Bank transfer details**: shown after checkout, in the order lookup and in the email, with the order code as the transfer reference. The page also draws a **VietQR** code that fills in the account, amount and reference in a banking app. The payload is built on the server following the NAPAS/EMVCo format, so no order data goes to a third-party QR service. Details disappear once the shop confirms the order. Without `BANK_*` settings, a clearly marked sample account is shown.
- **Order management** at `/admin`: password login, orders filtered by status, and status changes. Cancelling an order returns its items to stock.
- **Order confirmation email**: sent after the HTTP response, so a slow or failing mail server never blocks or breaks an order.
- **Rate limiting**: 120 API requests per minute per IP, 10 orders, 20 order lookups and 10 admin logins per 15 minutes. Over the limit, the API answers `429` with a `Retry-After` header.

## Backend design notes

Most of the business logic is in `src/services/orders.service.js`:

- **Never trust prices from the client.** The browser sends only product ids and quantities. The server reads prices from the database and computes the subtotal and shipping fee itself.
- **One transaction per order.** Checking stock, creating the order, inserting its items and decrementing stock all run inside `BEGIN … COMMIT`. If any item is short, everything is rolled back.
- **Row locks prevent overselling.** `SELECT … FOR UPDATE` makes a second buyer of the last item wait until the first one commits, and then the second buyer sees that the stock is gone. Rows are locked in id order to avoid deadlocks.
- **Price snapshot.** `order_items` stores the name and unit price at purchase time, so later price changes do not alter old orders.
- **Order lookup needs the phone number too**, so guessing an order code does not expose a customer's address.
- **Admin sessions.** Passwords are hashed with scrypt and a random salt. The session token lives in an `HttpOnly`, `SameSite=Strict` cookie, and the database stores only its SHA-256 hash, so sessions can be revoked and a database leak does not expose them.
- **Order status is a state machine.** `pending → confirmed → shipping → completed`, and any unfinished order can be cancelled. The order row is locked during a change, so two admins cancelling at once return the stock only once.
- **Testable app factory.** `createApp({ limits, notify })` lets tests turn off rate limits and replace the mailer with a stub.

## Project structure

```
men-lua-shop/
├── client/                    React app (Vite)
│   └── src/
│       ├── App.jsx            Shared state: products, cart, filters, dialogs
│       ├── admin/             Order management page (separate entry, admin.html)
│       ├── components/        Header, Story, Gallery, Shop, ProductCard, CartDrawer, Checkout...
│       ├── hooks/             useCart, useMotion, useToast
│       └── world/createWorld.js   Three.js scene (framework-free, with dispose())
├── src/                       Express API
│   ├── app.js                 createApp(): middleware, routes, error handler
│   ├── middleware/            rateLimit, requireAdmin
│   ├── routes/ → controllers/ → services/
│   ├── db.js                  Schema, migrations, seed data
│   └── data/products.js       Seed products
├── test/                      API and unit tests
├── Dockerfile, docker-compose.yml
└── public/images/             Product photos (not committed, see below)
```

## Running locally

Requirements: Node.js 20+ and PostgreSQL.

```bash
cp .env.example .env      # edit DATABASE_URL if your postgres password differs
npm install               # also installs the client's dependencies
npm run db:create         # creates the men_lua database
npm run build             # builds the React app into client/dist
npm run dev               # http://localhost:4100
```

Tables and seed products are created automatically on startup.

To manage orders, create an admin (it asks for a username and password), then open http://localhost:4100/admin. Run the command again to change the password.

```bash
npm run admin:create
```

For frontend work with hot reload, run `npm run dev:client` in a second terminal and open http://localhost:5173 (the admin page is at `/admin.html`). Vite forwards `/api` and `/images` to the Express server.

With `MAIL_TRANSPORT=ethereal` (the default in `.env.example`), confirmation emails go to a free Ethereal test inbox, and the server logs a link where you can read each email.

To show your own bank account, set `BANK_NAME`, `BANK_BIN` (the 6-digit bank code used by the QR code), `BANK_ACCOUNT` and `BANK_HOLDER` in `.env`. Common bank codes are listed in `.env.example`. Payments are not detected automatically: check your bank account, then confirm the order at `/admin`.

## Running with Docker

```bash
docker compose up --build   # app + PostgreSQL, http://localhost:4100
docker compose exec app npm run admin:create   # in a second terminal, to create an admin
```

## Deploying to Render

`render.yaml` describes the web service and its PostgreSQL database. In the Render dashboard choose **New → Blueprint**, pick this repository, and enter an admin username and password when asked. After that, Render deploys `main` each time CI passes.

On the free plan the site sleeps after 15 minutes without visitors, the database expires after 30 days, and SMTP is blocked, so confirmation emails are turned off.

## Tests

```bash
npm test
```

The order tests create their own temporary products and delete them afterwards, so they never change real stock.

## REST API

| Method | URL | Result |
|---|---|---|
| GET | `/api/products?category=Bát&q=men&sort=price_asc` | Product list. All parameters are optional. `sort`: `featured`, `price_asc`, `price_desc` |
| GET | `/api/products/:id` | One product, or 404 |
| GET | `/api/shipping` | `{ freeShipFrom, shippingFee }` |
| POST | `/api/orders` | 201 and the created order, plus `emailQueued`: whether a confirmation email will be attempted. Bank transfer orders include `bankTransfer` |
| GET | `/api/orders/:code?phone=0912345678` | The order, only if the code and phone number match |
| POST | `/api/admin/login` | Sets the session cookie. Body: `{ "username", "password" }` |
| POST | `/api/admin/logout` | 204 and ends the session |
| GET | `/api/admin/me` | The signed-in admin |
| GET | `/api/admin/orders?status=pending&page=1` | 20 orders per page, newest first, with the number of orders per status |
| PATCH | `/api/admin/orders/:code` | Changes the status. Body: `{ "status": "confirmed" }` |

Every `/api/admin` route except login needs the session cookie.

`POST /api/orders` body:

```json
{
  "customer": { "name": "Nguyễn Văn A", "phone": "0912345678", "email": "a@example.com", "address": "12 Lò Gốm street", "note": "" },
  "paymentMethod": "cod",
  "items": [{ "productId": "bat-sen", "quantity": 2 }]
}
```

Errors are returned as `{ "error": "..." }`:

| Status | Meaning |
|---|---|
| 400 | Invalid input |
| 401 | Not signed in, or wrong username or password |
| 404 | Not found |
| 409 | Not enough stock, or the order cannot move to that status |
| 413 | Request body over 20 KB |
| 429 | Too many requests |
| 500 | Server error |

## Product photos

The photos used during development come from other pottery shops' websites, so they are **not committed**. Without them, the site draws each product as an SVG from its shape and glaze. To add photos, put them in `public/images/` and name each file after the product id, for example `bat-ran.jpg`.

The shop name, products, prices and contact details are sample data.
