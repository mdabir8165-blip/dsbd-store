const jwt = require('jsonwebtoken');
const User = require('../models/User');

module.exports = async function(req, res, next) {
    const token = req.headers['authorization']?.split(' ')[1];
    if (!token) return res.status(401).json({ message: 'No token provided' });

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const user = await User.findById(decoded.id);
        
        if (!user) return res.status(401).json({ message: 'User not found' });

        // 🆕 সাসপেন্ড বা ব্যান চেক (প্রতিবার রিকোয়েস্টে)
        if (user.accountStatus === 'suspended') {
            if (user.suspensionEnd && user.suspensionEnd < new Date()) {
                // সময় শেষ, অটো আনসাসপেন্ড
                user.accountStatus = 'active';
                user.suspensionReason = null;
                user.suspensionEnd = null;
                await user.save();
            } else {
                return res.status(403).json({ 
                    status: 'suspended',
                    message: `Account Suspended. Reason: ${user.suspensionReason || 'Violation of terms'}`,
                    until: user.suspensionEnd ? user.suspensionEnd.toLocaleDateString() : 'Further notice'
                });
            }
        }

        if (user.accountStatus === 'banned') {
            return res.status(403).json({ status: 'banned', message: 'Your account has been permanently banned.' });
        }

        req.user = user;
        next();
    } catch (err) {
        res.status(401).json({ message: 'Invalid token' });
    }
};