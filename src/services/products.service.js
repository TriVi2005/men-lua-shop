// Service: chỉ lo nghiệp vụ và truy vấn database, không biết gì về req/res.
import { pool } from '../db.js';
import { HttpError } from '../httpError.js';

const COLUMNS = 'id, name, category, shape, pattern, color, image, price, size, description, stock';

// Chỉ cho phép các kiểu sắp xếp có sẵn, không bao giờ nối chuỗi người dùng gửi vào ORDER BY.
const SORTS = {
  featured: 'position, id',
  price_asc: 'price ASC, id',
  price_desc: 'price DESC, id',
};

export async function listProducts({ category, q, sort = 'featured' } = {}) {
  // Object.hasOwn chứ không phải SORTS[sort]: "constructor" là thuộc tính có sẵn của mọi object nên SORTS[sort] vẫn có giá trị.
  if (!Object.hasOwn(SORTS, sort)) throw new HttpError(400, `sort phải là một trong: ${Object.keys(SORTS).join(', ')}`);
  // ?q=a&q=b được Express đưa vào thành mảng ['a', 'b'].
  if (Array.isArray(category) || Array.isArray(q)) throw new HttpError(400, 'category và q chỉ được gửi một lần');

  const where = [];
  const params = [];
  if (category) {
    params.push(category);
    where.push(`category = $${params.length}`);
  }
  if (q && q.trim()) {
    // Thoát các ký tự đặc biệt của LIKE để "50%" được tìm đúng nghĩa đen.
    params.push(`%${q.trim().replace(/[\\%_]/g, '\\$&')}%`);
    where.push(`name ILIKE $${params.length}`);
  }

  const sql = `SELECT ${COLUMNS} FROM products
    ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
    ORDER BY ${SORTS[sort]}`;
  const { rows } = await pool.query(sql, params);
  return rows;
}

export async function getProduct(id) {
  const { rows } = await pool.query(`SELECT ${COLUMNS} FROM products WHERE id = $1`, [id]);
  if (!rows.length) throw new HttpError(404, 'Không tìm thấy sản phẩm');
  return rows[0];
}
