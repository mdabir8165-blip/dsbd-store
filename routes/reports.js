const express = require('express');
const router = express.Router();
const Report = require('../models/Report');
const App = require('../models/App');
const auth = require('../middleware/auth');

// 🆕 রিপোর্ট তৈরি করা (লগইন করা ইউজার)
router.post('/', auth, async (req, res) => {
    try {
        const { appId, reason, description } = req.body;
        if (!appId) return res.status(400).json({ message: 'App ID is required' });
        if (!reason) return res.status(400).json({ message: 'Reason is required' });

        const app = await App.findById(appId);
        if (!app) return res.status(404).json({ message: 'App not found' });

        // 🆕 রিপোর্টের টার্গেট = অ্যাপের ডেভেলপার
        const reportedUserId = app.uploadedBy;
        if (!reportedUserId) {
            return res.status(400).json({ message: 'This app has no developer to report against.' });
        }

        // 🆕 একই ইউজার একই অ্যাপ একবারই রিপোর্ট করতে পারবে
        const existing = await Report.findOne({
            appId,
            reportedBy: req.user._id,
            status: 'pending'
        });
        if (existing) {
            return res.status(400).json({ message: 'You have already reported this app.' });
        }

        const fullReason = description ? `${reason} - ${description}` : reason;

        const report = new Report({
            reportedUserId,
            reportedBy: req.user._id,
            appId,
            reason: fullReason
        });
        await report.save();

        res.json({ success: true, message: 'Report submitted successfully. Our team will review it.' });
    } catch (err) {
        console.error('Report create error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// 🆕 ডেভেলপার নিজের অ্যাপের রিপোর্ট দেখবে
router.get('/developer', auth, async (req, res) => {
    try {
        if (req.user.role !== 'developer') {
            return res.status(403).json({ message: 'Access denied' });
        }

        const reports = await Report.find({ reportedUserId: req.user._id })
            .populate('appId', 'name iconUrl packageName')
            .populate('reportedBy', 'name email')
            .sort({ createdAt: -1 });

        res.json({ reports });
    } catch (err) {
        console.error('Developer reports error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

module.exports = router;