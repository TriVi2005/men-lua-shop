import { Router } from 'express';
import * as ctrl from '../controllers/orders.controller.js';

export const ordersRouter = Router();

ordersRouter.post('/', ctrl.create); // POST /api/orders
ordersRouter.get('/:code', ctrl.detail); // GET /api/orders/:code?phone=
