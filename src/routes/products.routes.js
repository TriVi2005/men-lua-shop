// Route: chỉ khai báo URL nào gọi hàm controller nào.
import { Router } from 'express';
import * as ctrl from '../controllers/products.controller.js';

export const productsRouter = Router();

productsRouter.get('/', ctrl.list); // GET /api/products?category=&q=&sort=
productsRouter.get('/:id', ctrl.detail); // GET /api/products/:id
