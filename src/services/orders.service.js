import { randomInt } from 'node:crypto';
import { pool } from '../db.js';
import { HttpError } from '../httpError.js';
import { bankTransferFor } from './payment.service.js';

export const FREE_SHIP_FROM = 1_000_000;
export const SHIPPING_FEE = 30_000;
const MAX_QTY = 20;
const PHONE = /^0\d{9}$/;

export const shippingFee = (subtotal) => (subtotal === 0 || subtotal >= FREE_SHIP_FROM ? 0 : SHIPPING_FEE);

// Kiểm tra dữ liệu khách gửi lên. Trả về dữ liệu đã làm sạch, hoặc ném lỗi 400.
function validate(body) {
  const text = (v) => (typeof v === 'string' ? v.trim() : '');
  const name = text(body?.customer?.name);
  const phone = text(body?.customer?.phone).replace(/\s/g, '');
  const address = text(body?.customer?.address);
  const note = text(body?.customer?.note);
  const email = text(body?.customer?.email).toLowerCase(); // không bắt buộc, dùng để gửi email xác nhận
  const paymentMethod = body?.paymentMethod;

  if (!name || name.length > 100) throw new HttpError(400, 'Họ tên là bắt buộc, tối đa 100 ký tự');
  if (!PHONE.test(phone)) throw new HttpError(400, 'Số điện thoại cần đủ 10 chữ số, bắt đầu bằng 0');
  if (email && (email.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) throw new HttpError(400, 'Email không hợp lệ');
  if (address.length < 8 || address.length > 300) throw new HttpError(400, 'Địa chỉ cần từ 8 đến 300 ký tự');
  if (note.length > 500) throw new HttpError(400, 'Ghi chú tối đa 500 ký tự');
  if (!['cod', 'bank'].includes(paymentMethod)) throw new HttpError(400, 'paymentMethod phải là cod hoặc bank');

  if (!Array.isArray(body.items) || body.items.length === 0) throw new HttpError(400, 'Giỏ hàng đang trống');
  if (body.items.length > 50) throw new HttpError(400, 'Đơn có quá nhiều dòng sản phẩm');

  // Gộp các dòng trùng sản phẩm: [{a,1},{a,2}] thành a: 3.
  const qty = new Map();
  for (const item of body.items) {
    const id = text(item?.productId);
    const n = item?.quantity;
    if (!id) throw new HttpError(400, 'Mỗi sản phẩm cần có productId');
    if (!Number.isInteger(n) || n < 1) throw new HttpError(400, 'quantity phải là số nguyên từ 1 trở lên');
    qty.set(id, (qty.get(id) ?? 0) + n);
  }
  for (const n of qty.values()) {
    if (n > MAX_QTY) throw new HttpError(400, `Mỗi sản phẩm mua tối đa ${MAX_QTY} chiếc`);
  }

  return { name, phone, email, address, note, paymentMethod, qty };
}

const newCode = () => 'ML' + randomInt(0, 36 ** 6).toString(36).toUpperCase().padStart(6, '0');

export async function createOrder(body) {
  const input = validate(body);
  const ids = [...input.qty.keys()];

  // Mọi bước dưới đây nằm trong một transaction: hoặc tất cả thành công, hoặc không có gì thay đổi.
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // FOR UPDATE khoá các dòng sản phẩm này đến khi COMMIT, để hai người mua cùng lúc
    // không cùng thấy "còn 1 chiếc" rồi cùng mua được. ORDER BY id để tránh deadlock.
    const { rows: products } = await client.query(
      'SELECT id, name, price, stock FROM products WHERE id = ANY($1) ORDER BY id FOR UPDATE',
      [ids]
    );
    const byId = new Map(products.map((p) => [p.id, p]));

    for (const id of ids) {
      const p = byId.get(id);
      if (!p) throw new HttpError(400, `Không có sản phẩm "${id}"`);
      if (p.stock < input.qty.get(id)) {
        throw new HttpError(409, `${p.name} chỉ còn ${p.stock} chiếc`);
      }
    }

    // Giá lấy từ database, không lấy từ trình duyệt gửi lên.
    const items = ids.map((id) => {
      const p = byId.get(id);
      return { productId: id, name: p.name, unitPrice: p.price, quantity: input.qty.get(id) };
    });
    const subtotal = items.reduce((s, i) => s + i.unitPrice * i.quantity, 0);
    const fee = shippingFee(subtotal);

    // Mã đơn ngẫu nhiên; nếu trùng (rất hiếm) thì thử mã khác. SAVEPOINT để lỗi trùng không huỷ cả transaction.
    let order;
    for (let attempt = 0; !order; attempt++) {
      await client.query('SAVEPOINT new_code');
      try {
        const { rows } = await client.query(
          `INSERT INTO orders (code, customer_name, phone, email, address, note, payment_method, subtotal, shipping_fee, total)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
           RETURNING id, code, status, created_at`,
          [newCode(), input.name, input.phone, input.email, input.address, input.note, input.paymentMethod, subtotal, fee, subtotal + fee]
        );
        order = rows[0];
      } catch (err) {
        if (err.code !== '23505' || attempt >= 4) throw err; // 23505 = trùng giá trị UNIQUE
        await client.query('ROLLBACK TO SAVEPOINT new_code');
      }
    }

    for (const i of items) {
      await client.query(
        'INSERT INTO order_items (order_id, product_id, name, unit_price, quantity) VALUES ($1, $2, $3, $4, $5)',
        [order.id, i.productId, i.name, i.unitPrice, i.quantity]
      );
      await client.query('UPDATE products SET stock = stock - $1 WHERE id = $2', [i.quantity, i.productId]);
    }

    await client.query('COMMIT');

    return {
      code: order.code,
      status: order.status,
      customer: { name: input.name, phone: input.phone, email: input.email, address: input.address, note: input.note },
      paymentMethod: input.paymentMethod,
      items: items.map((i) => ({ ...i, lineTotal: i.unitPrice * i.quantity })),
      subtotal,
      shippingFee: fee,
      total: subtotal + fee,
      bankTransfer: bankTransferFor({ code: order.code, paymentMethod: input.paymentMethod, total: subtotal + fee }),
      createdAt: order.created_at,
    };
  } catch (err) {
    // Mất kết nối thì ROLLBACK cũng lỗi (PostgreSQL đã tự hủy transaction). Bỏ qua để giữ lại lỗi gốc.
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

export const ORDER_COLUMNS =
  'id, code, status, customer_name, phone, email, address, note, payment_method, subtotal, shipping_fee, total, created_at';

// Đổi dòng trong database thành đơn hàng trả về cho client. Dùng chung cho tra cứu đơn và trang quản trị.
export function toOrder(o, items) {
  return {
    code: o.code,
    status: o.status,
    customer: { name: o.customer_name, phone: o.phone, email: o.email, address: o.address, note: o.note },
    paymentMethod: o.payment_method,
    items: items.map((i) => ({
      productId: i.product_id,
      name: i.name,
      unitPrice: i.unit_price,
      quantity: i.quantity,
      lineTotal: i.unit_price * i.quantity,
    })),
    subtotal: o.subtotal,
    shippingFee: o.shipping_fee,
    total: o.total,
    // Chỉ hiện tài khoản khi đơn còn chờ. Đơn đã xác nhận là đã nhận tiền, hiện nữa thì khách có thể chuyển lần hai.
    bankTransfer: o.status !== 'pending' ? null : bankTransferFor({ code: o.code, paymentMethod: o.payment_method, total: o.total }),
    createdAt: o.created_at,
  };
}

// Tra cứu đơn: phải đúng cả mã đơn và số điện thoại, để người khác đoán mã không xem được thông tin khách.
export async function getOrder(code, phone) {
  const notFound = () => new HttpError(404, 'Không tìm thấy đơn hàng với mã và số điện thoại này');
  const cleanPhone = String(phone ?? '').replace(/\s/g, '');
  if (!PHONE.test(cleanPhone)) throw notFound(); // chắc chắn không có đơn nào, khỏi hỏi database

  const { rows } = await pool.query(
    `SELECT ${ORDER_COLUMNS} FROM orders WHERE code = $1 AND phone = $2`,
    [String(code).toUpperCase(), cleanPhone]
  );
  if (!rows.length) throw notFound();
  const o = rows[0];

  const { rows: items } = await pool.query(
    'SELECT product_id, name, unit_price, quantity FROM order_items WHERE order_id = $1 ORDER BY id',
    [o.id]
  );

  return toOrder(o, items);
}
