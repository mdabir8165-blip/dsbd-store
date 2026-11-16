const express = require('express');
const router = express.Router();
const User = require('../models/User');
const App = require('../models/App');
const Ad = require('../models/Ad');
const Report = require('../models/Report');
const Transaction = require('../models/Transaction');
const auth = require('../middleware/auth');
const bcrypt = require('bcryptjs');

// ১. ড্যাশবোর্ড স্ট্যাটস
router.get('/stats', auth, async (req, res) => {
    if (!['admin', 'moderator'].includes(req.user.role)) return res.status(403).json({ message: 'Access denied' });
    try {
        const totalUsers = await User.countDocuments({ role: 'user' });
        const totalDevs = await User.countDocuments({ role: 'developer' });
        const pendingApps = await App.countDocuments({ status: 'pending' });
        const totalRevenue = await Transaction.aggregate([{ $match: { status: 'completed' } }, { $group: { _id: null, total: { $sum: '$platformCommission' } } }]);
        res.json({ totalUsers, totalDevs, pendingApps, totalRevenue: totalRevenue[0] ? totalRevenue[0].total : 0 });
    } catch (err) { res.status(500).json({ message: 'Server error' }); }
});

// ২. ইউজার ম্যানেজমেন্ট (ব্যান, সাব-অ্যাডমিন তৈরি, ডিলিট রিকোয়েস্ট)
router.get('/users', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ message: 'Only Super Admin can view users' });
    const users = await User.find({ role: 'user', accountStatus: { $ne: 'pending_deletion' } }).select('-password');
    res.json({ users });
});

router.get('/deleted-requests', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ message: 'Access denied' });
    const users = await User.find({ accountStatus: 'pending_deletion' }).select('-password');
    res.json({ users });
});

router.put('/user/ban/:id', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ message: 'Access denied' });
    const { reason, message } = req.body;
    await User.findByIdAndUpdate(req.params.id, { 
        accountStatus: 'suspended', 
        suspensionReason: reason, 
        suspensionMessage: message 
    });
    res.json({ success: true, message: 'User banned and message saved' });
});

router.put('/make-subadmin/:id', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ message: 'Access denied' });
    await User.findByIdAndUpdate(req.params.id, { role: 'moderator', isSubAdmin: true });
    res.json({ success: true, message: 'User promoted to Sub-Admin' });
});

// ৩. ডেভেলপার ম্যানেজমেন্ট
router.get('/pending-developers', auth, async (req, res) => {
    if (!['admin', 'moderator'].includes(req.user.role)) return res.status(403).json({ message: 'Access denied' });
    const users = await User.find({ developerStatus: 'pending' }).select('-password');
    res.json({ users });
});

router.put('/approve-developer/:id', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ message: 'Access denied' });
    const user = await User.findById(req.params.id);
    user.developerStatus = 'approved';
    user.role = 'developer';
    await user.save();
    res.json({ success: true });
});

router.put('/reject-developer/:id', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ message: 'Access denied' });
    const user = await User.findById(req.params.id);
    user.developerStatus = 'rejected';
    user.role = 'user';
    await user.save();
    res.json({ success: true });
});

// ৪. রিপোর্ট মডারেশন
router.get('/reports', auth, async (req, res) => {
    if (!['admin', 'moderator'].includes(req.user.role)) return res.status(403).json({ message: 'Access denied' });
    const reports = await Report.find({ status: 'pending' }).populate('reportedUserId', 'name email').populate('reportedBy', 'name');
    res.json({ reports });
});

router.put('/reports/resolve/:id', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ message: 'Access denied' });
    await Report.findByIdAndUpdate(req.params.id, { status: 'resolved' });
    res.json({ success: true });
});

// ৫. এড স্টোর ম্যানেজমেন্ট (অ্যাডমিন নতুন অ্যাড তৈরি, অ্যাপ্রুভ)
router.post('/ads/create', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ message: 'Access denied' });
    const { title, description, imageUrl, targetUrl, budget } = req.body;
    const ad = new Ad({ title, description, imageUrl, targetUrl, budget, status: 'active' });
    await ad.save();
    res.json({ success: true, ad });
});

router.get('/ads', auth, async (req, res) => {
    if (!['admin', 'moderator'].includes(req.user.role)) return res.status(403).json({ message: 'Access denied' });
    const ads = await Ad.find().populate('developerId', 'name');
    res.json({ ads });
});

// ৬. পিন এবং পাসওয়ার্ড চেঞ্জ
router.post('/change-password', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ message: 'Access denied' });
    const { oldPassword, newPassword } = req.body;
    const user = await User.findById(req.user._id);
    const isMatch = await user.comparePassword(oldPassword);
    if (!isMatch) return res.status(400).json({ message: 'Current password incorrect' });
    user.password = newPassword;
    await user.save();
    res.json({ success: true });
});

router.post('/update-pin', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ message: 'Access denied' });
    const { oldPin, newPin } = req.body;
    const user = await User.findById(req.user._id);
    if (user.securityPin !== oldPin) return res.status(400).json({ message: 'Current PIN incorrect' }); // বা bcrypt compare
    user.securityPin = newPin;
    await user.save();
    res.json({ success: true });
});

module.exports = router;