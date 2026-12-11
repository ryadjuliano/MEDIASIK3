const jwt = require('jsonwebtoken');

const protect = (req, res, next) => {
    let token;

    if (
        req.headers.authorization &&
        req.headers.authorization.startsWith('Bearer')
    ) {
        try {
            token = req.headers.authorization.split(' ')[1];

            // Verify token
            const decoded = jwt.verify(token, process.env.JWT_SECRET);

            // Add user to request (for example only, in real apps get user from DB)
            req.user = {
                id: decoded.id,
                name: decoded.name,
                email: decoded.email,
                role: decoded.role
            };

            next();
        } catch (error) {
            console.error(error);
            res.status(401).json({ message: 'Not authorized' });
        }
    }

    if (!token) {
        res.status(401).json({ message: 'Not authorized, no token' });
    }
};

// Usage: router.get('/', protect, requireRole('super_admin', 'hse'), handler)
const requireRole = (...allowedRoles) => (req, res, next) => {
    if (!allowedRoles.includes(req.user?.role)) {
        return res.status(403).json({ message: 'Forbidden: insufficient role' });
    }
    next();
};

module.exports = { protect, requireRole };
