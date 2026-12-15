// Quản lý đơn hàng: xem danh sách và đổi trạng thái. Chỉ người quản trị gọi được (xem requireAdmin).
import { pool } from '../db.js';
import { HttpError } from '../httpError.js';
import { ORDER_COLUMNS, toOrder } from './orders.service.js';

const PAGE_SIZE = 20;

// Từ mỗi trạng thái chỉ chuyển được sang các trạng thái này. Mảng rỗng: đơn đã kết thúc.
const NEXT = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['shipping', 'cancelled'],
  shipping: ['completed', 'cancelled'], // hủy khi đang giao: khách không nhận, hàng quay về kho
  completed: [],
  cancelled: [],
};
const STATUSES = Object.keys(NEXT);

export async function listOrders({ status, page = '1' } = {}) {
  if (status !== undefined && !STATUSES.includes(status)) {
    throw new HttpError(400, `status phải là một trong: ${STATUSES.join(', ')}`);
  }
  if (!/^[1-9]\d{0,5}$/.test(page)) throw new HttpError(400, 'page phải là số nguyên từ 1 trở lên');

  const { rows: groups } = await pool.query('SELECT status, count(*)::int AS n FROM orders GROUP BY status');
  const counts = Object.fromEntries(STATUSES.map((s) => [s, 0]));
  for (const g of groups) counts[g.status] = g.n;
  const total = status ? counts[status] : groups.reduce((sum, g) => sum + g.n, 0);

  const { rows } = await pool.query(
    `SELECT ${ORDER_COLUMNS} FROM orders
     WHERE $1::text IS NULL OR status = $1
     ORDER BY id DESC LIMIT $2 OFFSET $3`,
    [status ?? null, PAGE_SIZE, (Number(page) - 1) * PAGE_SIZE]
  );
  // Lấy món của mọi đơn trong trang bằng một truy vấn, thay vì mỗi đơn một truy vấn (lỗi N+1).
  const { rows: items } = await pool.query(
    'SELECT order_id, product_id, name, unit_price, quantity FROM order_items WHERE order_id = ANY($1) ORDER BY id',
    [rows.map((o) => o.id)]
  );
  const itemsOf = new Map(rows.map((o) => [o.id, []]));
  for (const i of items) itemsOf.get(i.order_id).push(i);

  return {
    orders: rows.map((o) => ({ ...toOrder(o, itemsOf.get(o.id)), nextStatuses: NEXT[o.status] ?? [] })),
    counts,
    total,
    page: Number(page),
    pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
  };
}

export async function changeStatus(code, status) {
  if (!STATUSES.includes(status)) throw new HttpError(400, `status phải là một trong: ${STATUSES.join(', ')}`);

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Khóa đơn để hai người cùng bấm Hủy thì chỉ một lần được cộng lại kho.
    const { rows } = await client.query('SELECT id, code, status FROM orders WHERE code = $1 FOR UPDATE', [code.toUpperCase()]);
    if (!rows.length) throw new HttpError(404, 'Không tìm thấy đơn hàng');
    const order = rows[0];
    if (!NEXT[order.status]?.includes(status)) {
      throw new HttpError(409, 'Không chuyển được sang trạng thái này. Đơn có thể vừa được người khác cập nhật');
    }

    if (status === 'cancelled') {
      // Khóa sản phẩm theo thứ tự id giống lúc đặt hàng, để hai bên không khóa chéo nhau (deadlock).
      await client.query(
        `SELECT id FROM products WHERE id IN (SELECT product_id FROM order_items WHERE order_id = $1)
         ORDER BY id FOR UPDATE`,
        [order.id]
      );
      // Mỗi sản phẩm chỉ có một dòng trong đơn, vì lúc đặt hàng đã gộp các dòng trùng.
      await client.query(
        `UPDATE products p SET stock = p.stock + i.quantity
         FROM order_items i WHERE i.order_id = $1 AND i.product_id = p.id`,
        [order.id]
      );
    }

    await client.query('UPDATE orders SET status = $1 WHERE id = $2', [status, order.id]);
    await client.query('COMMIT');
    return { code: order.code, status, nextStatuses: NEXT[status] };
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {}); // mất kết nối thì ROLLBACK cũng lỗi, giữ lại lỗi gốc
    throw err;
  } finally {
    client.release();
  }
}
