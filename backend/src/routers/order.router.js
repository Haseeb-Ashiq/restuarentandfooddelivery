const express = require('express');
const { addOrder, getOrders, getOrder, updateOrderStatus, getSalesStats, getSalesReport, getDeadLetterOrders, retryDeadLetterOrder } = require('../controllers/order.controller');
const { authMiddleware } = require('../middlewares/auth.middleware');
// const { addTable, getTables, getTable, updateTable, deleteTable } = require('../controllers/table.controller');

orderRouter = express.Router();

orderRouter.post('/add-order', addOrder);
orderRouter.get('/sales-stats', authMiddleware, getSalesStats);
orderRouter.get('/sales-report', authMiddleware, getSalesReport);
orderRouter.get('/dead-letter', authMiddleware, getDeadLetterOrders);
orderRouter.post('/dead-letter/:id/retry', authMiddleware, retryDeadLetterOrder);
orderRouter.get('/get-orders', getOrders);
orderRouter.get('/get-order/:id', getOrder);
orderRouter.patch('/update-status/:id', authMiddleware, updateOrderStatus);
// orderRouter.get('/get-table/:id', authMiddleware, getTable);
// orderRouter.patch('/update-table/:id', authMiddleware, updateTable);
// orderRouter.delete('/delete-table/:id', authMiddleware, deleteTable);

module.exports = orderRouter;