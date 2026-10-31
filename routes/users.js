const express = require('express');
const router = express.Router();
const User = require('../models/User');
const auth = require('../middleware/auth');

// নিজের প্রোফাইল দেখা
router.get('/me', auth, async (req, res) => {
    try {
        const user = await User.findById(req.user._id).select('-password');
        res.json({ user });
    } catch (err) {
        res.status(500).json({ message: 'Failed to load profile' });
    }
});

// প্রোফাইল আপডেট (নাম, অ্যাভাটার)
router.put('/me', auth, async (req, res) => {
    try {
        const { name, avatarUrl } = req.body;
        const user = await User.findById(req.user._id);
        
        if (name) user.name = name;
        if (avatarUrl) user.avatarUrl = avatarUrl;
        
        await user.save();
        res.json({ success: true, message: 'Profile updated', user });
    } catch (err) {
        res.status(500).json({ message: 'Update failed' });
    }
});

module.exports = router;