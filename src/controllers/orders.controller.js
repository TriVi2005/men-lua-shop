import * as orders from '../services/orders.service.js';

export async function create(req, res) {
  const order = await orders.createOrder(req.body);
  res.status(201).json(order);
}

export async function detail(req, res) {
  res.json(await orders.getOrder(req.params.code, req.query.phone));
}

export function shippingRules(req, res) {
  res.json({ freeShipFrom: orders.FREE_SHIP_FROM, shippingFee: orders.SHIPPING_FEE });
}
