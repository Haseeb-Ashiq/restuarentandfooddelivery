const express = require('express');
const fs = require('fs');
const path = require('path');
const multer = require('multer');
const { authMiddleware } = require('../middlewares/auth.middleware');
const { requirePrivilege } = require('../middlewares/privilege.middleware');
const { customerAuthMiddleware } = require('../middlewares/customer.auth.middleware');
const { deleteCustomer, updateCustomer, getCustomer, getStaffCustomer, getCustomers, login, register, getCustomerMessages, addCustomerMessage, getStaffMessageThreads, getStaffCustomerMessages, replyStaffCustomerMessage } = require('../controllers/customer.controller');
const { reviewByCustomer } = require('../controllers/menu.controller');

const uploadDir = path.join(__dirname, '../uploads');
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, uploadDir);
    },
    filename: function (req, file, cb) {
        cb(null, file.filename + '-' + Date.now() + '-' + file.originalname);
    }
});
const upload = multer({
    storage: storage,
    limits: { fileSize: 5 * 1024 * 1024 * 1024 }
});

customerRouter = express.Router();

customerRouter.post('/register', register);
customerRouter.post('/customer-login',login);
customerRouter.get('/get-customers', getCustomers);
customerRouter.get('/messages', customerAuthMiddleware, getCustomerMessages);
customerRouter.post('/messages', customerAuthMiddleware, addCustomerMessage);
customerRouter.get('/staff-messages', authMiddleware, requirePrivilege('messages', 'view'), getStaffMessageThreads);
customerRouter.get('/staff-messages/:customerId', authMiddleware, requirePrivilege('messages', 'view'), getStaffCustomerMessages);
customerRouter.get('/staff-customer/:id', authMiddleware, requirePrivilege('guests', 'view'), getStaffCustomer);
customerRouter.post('/staff-messages/:customerId', authMiddleware, requirePrivilege('messages', 'create'), replyStaffCustomerMessage);
customerRouter.get('/get-customer/:id', customerAuthMiddleware, getCustomer);
customerRouter.patch('/update-customer/:id', customerAuthMiddleware, upload.single('image'), updateCustomer);
customerRouter.delete('/delete-customer/:id', authMiddleware, requirePrivilege('guests', 'delete'), deleteCustomer);
customerRouter.patch('/reviewbycusmter/:id',customerAuthMiddleware,reviewByCustomer);
module.exports = customerRouter;
