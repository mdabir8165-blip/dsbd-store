const express = require('express');
const router = express.Router();
const User = require('../models/User');
const App = require('../models/App');
const Ad = require('../models/Ad');
const Transaction = require('../models/Transaction');
const auth = require('../middleware/auth');

// 🆕 ১. অ্যাডমিন ড্যাশবোর্ড ডাটা (Stats)
router.get('/stats', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ message: 'Access denied' });
    try {
        const totalUsers = await User.countDocuments({ role: 'user' });
        const totalDevs = await User.countDocuments({ role: 'developer' });
        const totalApps = await App.countDocuments();
        const pendingApps = await App.countDocuments({ status: 'pending' });
        const pendingDevs = await User.countDocuments({ developerStatus: 'pending' });
        const totalRevenue = await Transaction.aggregate([{ $match: { status: 'completed' } }, { $group: { _id: null, total: { $sum: '$platformCommission' } } }]);
        
        res.json({ 
            totalUsers, totalDevs, totalApps, pendingApps, pendingDevs, 
            totalRevenue: totalRevenue[0] ? totalRevenue[0].total : 0 
        });
    } catch (err) { res.status(500).json({ message: 'Server error' }); }
});

// 🆕 ২. আলাদা ইউজার এবং ডেভেলপার লিস্ট
router.get('/users', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ message: 'Access denied' });
    const users = await User.find({ role: 'user', accountStatus: { $ne: 'pending_deletion' } }).select('-password');
    res.json({ users });
});

router.get('/deleted-requests', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ message: 'Access denied' });
    const users = await User.find({ accountStatus: 'pending_deletion' }).select('-password');
    res.json({ users });
});

// 🆕 ৩. ইউজার ব্যান/সাসপেন্ড এবং ডিলিট রিকোয়েস্ট অ্যাপ্রুভ
router.put('/user/ban/:id', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ message: 'Access denied' });
    await User.findByIdAndUpdate(req.params.id, { accountStatus: 'suspended' });
    res.json({ success: true, message: 'User suspended' });
});

router.delete('/user/permanent-delete/:id', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ message: 'Access denied' });
    await User.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'User permanently deleted' });
});

// 🆕 ৪. সাব-অ্যাডমিন তৈরি করা (শুধু সুপার অ্যাডমিন পারবে)
router.put('/make-subadmin/:id', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ message: 'Access denied' });
    await User.findByIdAndUpdate(req.params.id, { role: 'moderator' });
    res.json({ success: true, message: 'User promoted to Sub-Admin (Moderator)' });
});

// 🆕 ৫. এড স্টোর ম্যানেজমেন্ট
router.get('/ads', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ message: 'Access denied' });
    const ads = await Ad.find().populate('developerId', 'name');
    res.json({ ads });
});

router.put('/ads/approve/:id', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ message: 'Access denied' });
    await Ad.findByIdAndUpdate(req.params.id, { status: 'active' });
    res.json({ success: true });
});

// 🆕 ৬. ট্রানজেকশন লিস্ট
router.get('/transactions', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ message: 'Access denied' });
    const transactions = await Transaction.find().populate('userId', 'name email').populate('appId', 'name');
    res.json({ transactions });
});

// 🆕 ৭. ডেভেলপার অ্যাপ্রুভাল (আগের `auth.js` থেকে এখানে আনা হলো)
router.get('/pending-developers', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ message: 'Access denied' });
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

module.exports = router;