const jwt = require('jsonwebtoken');
const User = require('../models/User');

const protect = async (req, res, next) => {
  let token;

  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    try {
      token = req.headers.authorization.split(' ')[1];
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      req.user = await User.findById(decoded.id).select('-password');
      return next();
    } catch (error) {
      console.error('[Auth] Token verification failed:', error.message);
      return res.status(401).json({ message: 'Not authorized, token failed' });
    }
  }

  return res.status(401).json({ message: 'Not authorized, no token' });
};

const admin = (req, res, next) => {
  const adminEmail = (process.env.ADMIN_EMAIL || '').toLowerCase().trim();
  const emailOk = !adminEmail || req.user?.email?.toLowerCase().trim() === adminEmail;
  if (req.user && req.user.role === 'admin' && emailOk) {
    next();
  } else {
    res.status(403).json({ message: 'Access denied: Only authorized admin can perform this action' });
  }
};

module.exports = { protect, admin };


