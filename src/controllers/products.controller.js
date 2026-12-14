// Controller: đọc dữ liệu từ request, gọi service, gửi response. Không viết SQL ở đây.
import * as products from '../services/products.service.js';

export async function list(req, res) {
  const { category, q, sort } = req.query;
  res.json(await products.listProducts({ category, q, sort }));
}

export async function detail(req, res) {
  res.json(await products.getProduct(req.params.id));
}
