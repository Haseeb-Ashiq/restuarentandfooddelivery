const express = require('express');
const { addOrder, getOrders, getOrder, updateOrderStatus, acceptDelivery, verifyDeliveryOtp, getSalesStats, getSalesReport } = require('../controllers/order.controller');
const { authMiddleware, optionalAuthMiddleware } = require('../middlewares/auth.middleware');
const { requirePrivilege } = require('../middlewares/privilege.middleware');
// const { addTable, getTables, getTable, updateTable, deleteTable } = require('../controllers/table.controller');

orderRouter = express.Router();

orderRouter.post('/add-order', addOrder);
orderRouter.get('/sales-stats', authMiddleware, requirePrivilege('reports', 'view'), getSalesStats);
orderRouter.get('/sales-report', authMiddleware, requirePrivilege('reports', 'view'), getSalesReport);
orderRouter.get('/get-orders', optionalAuthMiddleware, getOrders);
orderRouter.get('/get-order/:id', optionalAuthMiddleware, getOrder);
orderRouter.patch('/update-status/:id', authMiddleware, requirePrivilege('orders', 'edit'), updateOrderStatus);
orderRouter.patch('/accept-delivery/:id', authMiddleware, requirePrivilege('orders', 'edit'), acceptDelivery);
orderRouter.patch('/verify-delivery-otp/:id', authMiddleware, requirePrivilege('orders', 'edit'), verifyDeliveryOtp);
// orderRouter.get('/get-table/:id', authMiddleware, getTable);
// orderRouter.patch('/update-table/:id', authMiddleware, updateTable);
// orderRouter.delete('/delete-table/:id', authMiddleware, deleteTable);

module.exports = orderRouter;