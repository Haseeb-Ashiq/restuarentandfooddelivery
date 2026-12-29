const express = require('express');
const { addOrder, getOrders, getOrder, updateOrderStatus, acceptDelivery, verifyDeliveryOtp, getSalesStats, getSalesReport } = require('../controllers/order.controller');
const { authMiddleware, optionalAuthMiddleware } = require('../middlewares/auth.middleware');
// const { addTable, getTables, getTable, updateTable, deleteTable } = require('../controllers/table.controller');

orderRouter = express.Router();

orderRouter.post('/add-order', addOrder);
orderRouter.get('/sales-stats', authMiddleware, getSalesStats);
orderRouter.get('/sales-report', authMiddleware, getSalesReport);
orderRouter.get('/get-orders', optionalAuthMiddleware, getOrders);
orderRouter.get('/get-order/:id', optionalAuthMiddleware, getOrder);
orderRouter.patch('/update-status/:id', authMiddleware, updateOrderStatus);
orderRouter.patch('/accept-delivery/:id', authMiddleware, acceptDelivery);
orderRouter.patch('/verify-delivery-otp/:id', authMiddleware, verifyDeliveryOtp);
// orderRouter.get('/get-table/:id', authMiddleware, getTable);
// orderRouter.patch('/update-table/:id', authMiddleware, updateTable);
// orderRouter.delete('/delete-table/:id', authMiddleware, deleteTable);

module.exports = orderRouter;