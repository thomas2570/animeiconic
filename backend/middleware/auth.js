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

const ADMIN_EMAIL = 'ankursinghp2005@gmail.com';

const admin = (req, res, next) => {
  if (
    req.user &&
    req.user.role === 'admin' &&
    req.user.email?.toLowerCase().trim() === ADMIN_EMAIL
  ) {
    next();
  } else {
    res.status(403).json({ message: 'Access denied: Only authorized admin can perform this action' });
  }
};

module.exports = { protect, admin };


