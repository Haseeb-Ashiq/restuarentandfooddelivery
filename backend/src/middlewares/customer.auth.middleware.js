const jwt = require('jsonwebtoken');
const customerModels = require('../models/customer.models');
require('dotenv').config();

const customerAuthMiddleware = async (req, res, next) => {
    try {
        const header = req.headers.authorization;
        const bearer = typeof header === 'string' && header.startsWith('Bearer ') ? header.slice(7) : null;
        const token = req.cookies?.['customer-token'] || bearer;
        if (!token) return res.status(401).json({ message: 'Please log in again.' });
        const data = jwt.verify(token, process.env.JWT_SECRET);
        const customer = await customerModels.findById(data._id).select('-password').exec();
        if (!customer) return res.status(401).json({ message: 'Guest profile is no longer available.' });
        req._customer = customer;
        next();
    } catch (error) {
        if (error.name === 'TokenExpiredError') {
            return res.status(401).json({ message: 'Token has expired. Please log in again.' });
        }
        if (error.name === 'JsonWebTokenError') {
            return res.status(401).json({ message: 'Invalid authentication token.' });
        }
        return res.status(500).json({ message: 'Internal server error during authentication.' });
    }
};

module.exports = { customerAuthMiddleware };
