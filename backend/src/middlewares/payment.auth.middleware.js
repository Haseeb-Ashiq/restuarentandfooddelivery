const jwt = require('jsonwebtoken');
const customerModels = require('../models/customer.models');
const userModels = require('../models/user.models');
require('dotenv').config();

function readToken(req) {
  const header = req?.headers?.authorization;
  if (typeof header === 'string' && header.startsWith('Bearer ')) {
    const bearer = header.slice(7).trim();
    if (bearer) return bearer;
  }
  if (req?.cookies?.['customer-token']) return req.cookies['customer-token'];
  if (req?.cookies?.['user-token']) return req.cookies['user-token'];
  return '';
}

const paymentAuthMiddleware = async (req, res, next) => {
  try {
    const token = readToken(req);
    if (!token) return res.status(401).json({ message: 'Please log in again.' });
    const data = jwt.verify(token, process.env.JWT_SECRET);
    const customer = await customerModels.findById(data._id).select('-password').exec();
    if (customer) {
      req._customer = customer;
      return next();
    }
    const staff = await userModels.findById(data._id).select('-password').exec();
    if (staff) {
      req._user = { _id: staff._id, email: staff.email };
      req._staff = staff;
      return next();
    }
    return res.status(401).json({ message: 'Please log in again.' });
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({ message: 'Token has expired. Please log in again.' });
    }
    if (error.name === 'JsonWebTokenError' || error.name === 'NotBeforeError') {
      return res.status(401).json({ message: 'Invalid authentication token.' });
    }
    return res.status(500).json({ message: 'Internal server error during authentication.' });
  }
};

module.exports = { paymentAuthMiddleware };
