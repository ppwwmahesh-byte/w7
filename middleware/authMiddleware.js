const jwt = require('jsonwebtoken');

function verifyToken(req, res, next) {
  const token = req.headers['authorization']?.split(' ')[1]; // Expected "Bearer <token>"

  if (!token) {
    return res.status(403).json({ success: false, message: 'No token provided' });
  }

  jwt.verify(token, process.env.JWT_SECRET || 'fallback_secret_key', (err, decoded) => {
    if (err) {
      return res.status(401).json({ success: false, message: 'Unauthorized' });
    }
    req.user = decoded;
    next();
  });
}

function isAdmin(req, res, next) {
  // Accept both 'admin' and 'owner' roles for admin operations
  console.log('[AUTH DEBUG] User:', req.user?.username, 'Role:', req.user?.role);
  if (req.user && (req.user.role === 'admin' || req.user.role === 'owner')) {
    next();
  } else {
    console.error('[AUTH FAIL] Access denied for role:', req.user?.role);
    res.status(403).json({ success: false, message: 'Require Admin or Owner Role' });
  }
}

module.exports = { verifyToken, isAdmin };
