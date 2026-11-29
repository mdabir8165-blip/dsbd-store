const jwt = require('jsonwebtoken');
const User = require('../models/User');

module.exports = async function(req, res, next) {
    const token = req.headers['authorization']?.split(' ')[1];
    if (!token) return res.status(401).json({ message: 'No token provided' });

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const user = await User.findById(decoded.id);
        
        if (!user) return res.status(401).json({ message: 'User not found' });

        // 🆕 /verify রাউটের জন্য সাসপেন্ড চেক বাদ দিতে হবে, যাতে /verify রাউট রান হতে পারে
        if (req.originalUrl.includes('/api/auth/verify')) {
            req.user = user;
            return next(); 
        }

        // 🆕 অন্যান্য রাউটের জন্য সাসপেন্ড বা ব্যান চেক
        if (user.accountStatus === 'suspended' || user.accountStatus === 'banned') {
            return res.status(403).json({ 
                status: user.accountStatus,
                message: `Account ${user.accountStatus}.`
            });
        }

        req.user = user;
        next();
    } catch (err) {
        res.status(401).json({ message: 'Invalid token' });
    }
};