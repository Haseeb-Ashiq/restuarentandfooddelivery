const userModels = require("../models/user.models");
const { JwtVerify } = require("../utils/util");

function readToken(req) {
    const header = req?.headers?.authorization;
    if (typeof header === 'string' && header.startsWith('Bearer ')) {
        const bearer = header.slice(7).trim();
        if (bearer) return bearer;
    }
    if (typeof header === 'string' && header.trim() && !header.includes(' ')) return header.trim();
    if (req?.cookies?.['user-token']) return req.cookies['user-token'];
    if (req?.cookies?.token) return req.cookies.token;
    return '';
}

const optionalAuthMiddleware = async (req, res, next) => {
    try {
        const token = readToken(req);
        if (!token) return next();
        const data = await JwtVerify(token);
        if (data?._id) req._user = data;
    } catch (error) {
        // Public order reads still work without a valid staff token.
    }
    next();
}

const authMiddleware = async (req, res, next) => {
    try {
        const token = readToken(req);
        if (!token) {
            return res.status(401).json({ message: 'Token has expired. Please log in again.' });
        }
        const data = await JwtVerify(token);
        const user = await userModels.findById(data._id);
        if (!user) return res.status(401).json({ message: "User has no longer available." });
        req._user = data;
        next()
    } catch (error) {
        if (error.name === 'TokenExpiredError') {
            return res.status(401).json({ message: 'Token has expired. Please log in again.' });
        }
        if (error.name === 'JsonWebTokenError' || error.name === 'NotBeforeError') {
            return res.status(401).json({ message: 'Invalid authentication token.' });
        }

        return res.status(500).json({ message: 'Internal server error during authentication.' })
    }
}

module.exports = { authMiddleware, optionalAuthMiddleware }
