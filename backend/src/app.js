const express = require('express');
const cookieParser = require('cookie-parser');
const cors = require('cors');
const path = require('path');
const userRouter = require('./routers/user.router');
const customerRouter = require('./routers/customer.router');
const catagoryRouter = require('./routers/catagory.router');
const menuRouter = require('./routers/menu.router');
const tableRouter = require('./routers/table.router');
const orderRouter = require('./routers/order.router');
const designRouter = require('./routers/design.router');
const mediaRouter = require('./routers/media.router');
const settingsRouter = require('./routers/settings.router');
const paymentRouter = require('./routers/payment.router');
const dbConnection = require('./utils/db');
const app = express();
dbConnection();
app.use(cors({
    origin: "*",
    methods: "GET,POST,PATCH,DELETE,UPDATE",
    credentials: true
}))
app.use(cookieParser())
app.use(express.json({ limit: '5gb' }));
app.use("/public/", express.static(path.join(__dirname, "uploads")));
app.use('/api/v1/user', userRouter);
app.use('/api/v1/customer', customerRouter);
app.use('/api/v1/catagory', catagoryRouter);
app.use('/api/v1/menu', menuRouter);
app.use('/api/v1/table', tableRouter);
app.use('/api/v1/order', orderRouter);
app.use('/api/v1/design', designRouter);
app.use('/api/v1/media', mediaRouter);
app.use('/api/v1/settings', settingsRouter);
app.use('/api/v1/payment', paymentRouter);

module.exports = app;