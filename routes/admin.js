const express = require('express');
const router = express.Router();
const User = require('../models/User');
const App = require('../models/App');
const Ad = require('../models/Ad');
const Report = require('../models/Report');
const Transaction = require('../models/Transaction');
const auth = require('../middleware/auth');
const bcrypt = require('bcryptjs');

// ১. ড্যাশবোর্ড
router.get('/stats', auth, async (req, res) => {
    try {
        // 🆕 পুরনো ইউজারদেরও ধরার জন্য $or ব্যবহার করা হলো
        const totalUsers = await User.countDocuments({ role: 'user' });
        const activeUsers = await User.countDocuments({ 
            role: 'user', 
            $or: [
                { accountStatus: 'active' }, 
                { accountStatus: { $exists: false } }, 
                { accountStatus: null }
            ] 
        });
        const suspendedUsers = await User.countDocuments({ role: 'user', accountStatus: 'suspended' });
        const bannedUsers = await User.countDocuments({ role: 'user', accountStatus: 'banned' });

        const totalDevs = await User.countDocuments({ role: 'developer' });
        const pendingDevs = await User.countDocuments({ developerStatus: 'pending' });
        const approvedDevs = await User.countDocuments({ role: 'developer', developerStatus: 'approved' });

        const totalApps = await App.countDocuments();
        const pendingApps = await App.countDocuments({ status: 'pending' });
        const publishedApps = await App.countDocuments({ status: 'approved' });

        // 🆕 অ্যাড ক্যাম্পেইন স্ট্যাটস (আপাতত 0, কারণ অ্যাড স্টোর কাজ বাকি)
        const totalAdCampaigns = 0;
        const totalImpressions = 0;
        const totalClicks = 0;

        res.json({ 
            totalUsers, activeUsers, suspendedUsers, bannedUsers,
            totalDevs, pendingDevs, approvedDevs,
            totalApps, pendingApps, publishedApps,
            totalAdCampaigns, totalImpressions, totalClicks
        });
    } catch (err) { 
        console.error("Stats Error:", err);
        res.status(500).json({ message: 'Server error' }); 
    }
});
   

// ২. ইউজার ম্যানেজমেন্ট
router.get('/users', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ message: 'Access denied' });
    try {
        // 🆕 $or ব্যবহার করে চেক করা হলো: হয় accountStatus active থাকবে, অথবা ফিল্ডটা missing থাকবে
        const users = await User.find({ 
            role: 'user', 
            $or: [
                { accountStatus: 'active' },
                { accountStatus: { $exists: false } }, // পুরনো ইউজারদের জন্য
                { accountStatus: null }
            ]
        }).select('-password');
        
        res.json({ users });
    } catch (err) { 
        console.error(err);
        res.status(500).json({ message: 'Server error' }); 
    }
});

// 🆕 পেন্ডিং ডিলিটেশন (শুধু ইউজার)
router.get('/deleted-requests', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ message: 'Access denied' });
    try {
        const users = await User.find({ role: 'user', accountStatus: 'pending_deletion' }).select('-password');
        res.json({ users });
    } catch (err) { res.status(500).json({ message: 'Server error' }); }
});

// 🆕 সাসপেন্ডেড ইউজার লিস্ট
router.get('/suspended-users', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ message: 'Access denied' });
    try {
        const users = await User.find({ role: 'user', accountStatus: 'suspended' }).select('-password');
        res.json({ users });
    } catch (err) { res.status(500).json({ message: 'Server error' }); }
});

// 🆕 ইউজার সাসপেন্ড করা
router.put('/user/suspend/:id', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ message: 'Access denied' });
    try {
        const { reason, days, suspensionReference } = req.body; 
        const suspensionEnd = new Date();
        suspensionEnd.setDate(suspensionEnd.getDate() + parseInt(days));

        await User.findByIdAndUpdate(req.params.id, { 
            accountStatus: 'suspended', 
            suspensionReason: reason, 
            suspensionEnd: suspensionEnd,
            suspensionReference: suspensionReference || 'none' 
        });
        res.json({ success: true, message: 'User suspended successfully' });
    } catch (err) { res.status(500).json({ message: 'Server error' }); }
});

// 🆕 ইউজার আনসাসপেন্ড করা (ম্যানুয়াল)
router.put('/user/unsuspend/:id', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ message: 'Access denied' });
    try {
        await User.findByIdAndUpdate(req.params.id, { 
            accountStatus: 'active', 
            suspensionReason: null, 
            suspensionEnd: null 
        });
        res.json({ success: true, message: 'User activated successfully' });
    } catch (err) { res.status(500).json({ message: 'Server error' }); }
});

// ব্যান করা (স্থায়ী)
router.put('/user/ban/:id', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ message: 'Access denied' });
    try {
        await User.findByIdAndUpdate(req.params.id, { accountStatus: 'banned' });
        res.json({ success: true, message: 'User banned permanently' });
    } catch (err) { res.status(500).json({ message: 'Server error' }); }
});

// 🆕 ইউজারের সম্পূর্ণ ডিটেইলস (অ্যাডমিন দেখতে পারবে)
router.get('/user/:id', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ message: 'Access denied' });
    try {
        const user = await User.findById(req.params.id).select('-password');
        if (!user) return res.status(404).json({ message: 'User not found' });
        res.json({ user });
    } catch (err) { 
        console.error(err);
        res.status(500).json({ message: 'Server error' }); 
    }
});



// 🆕 সাব-অ্যাডমিন তৈরি করা (শুধুমাত্র সুপার অ্যাডমিন পারবে)
router.post('/create-subadmin', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ message: 'Only Super Admin can create Sub-Admins' });
    try {
        const { name, email, password, role } = req.body; 
        
        const existing = await User.findOne({ email });
        if (existing) return res.status(400).json({ message: 'Email already exists' });
        
        const user = new User({ name, email, password, role, isSubAdmin: true, developerStatus: 'none' });
        await user.save();
        res.json({ success: true, message: 'Sub-Admin created successfully' });
    } catch (err) { res.status(500).json({ message: 'Server error' }); }
});

// 🆕 সাব-অ্যাডমিন লিস্ট
router.get('/sub-admins', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ message: 'Access denied' });
    try {
        // শুধু সাব-অ্যাডমিনদের খোঁজা হচ্ছে
        const subAdmins = await User.find({ isSubAdmin: true }).select('-password');
        res.json({ subAdmins });
    } catch (err) { res.status(500).json({ message: 'Server error' }); }
});


// 🆕 সাব-অ্যাডমিন ডিলিট করা (সম্পূর্ণ ডিলিট)
router.delete('/sub-admin/:id', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ message: 'Access denied' });
    try {
        // সম্পূর্ণ ইউজার ডিলিট করে দেওয়া হলো
        await User.findByIdAndDelete(req.params.id);
        res.json({ success: true, message: 'Sub-Admin deleted successfully' });
    } catch (err) { res.status(500).json({ message: 'Server error' }); }
});

// ৩. ডেভেলপার ম্যানেজমেন্ট
router.get('/pending-developers', auth, async (req, res) => {
    if (!['admin', 'moderator'].includes(req.user.role)) return res.status(403).json({ message: 'Access denied' });
    try {
        const users = await User.find({ developerStatus: 'pending' }).select('-password');
        res.json({ users });
    } catch (err) { res.status(500).json({ message: 'Server error' }); }
});

router.get('/approved-developers', auth, async (req, res) => {
    if (!['admin', 'moderator'].includes(req.user.role)) return res.status(403).json({ message: 'Access denied' });
    try {
        // 🆕 accountStatus 'active' চেক করা হলো, যাতে pending_deletion বা suspended বাদ পড়ে
        const users = await User.find({ 
            role: 'developer', 
            isSubAdmin: false,
            accountStatus: 'active' 
        }).select('-password');
        res.json({ users });
    } catch (err) { res.status(500).json({ message: 'Server error' }); }
});

router.put('/approve-developer/:id', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ message: 'Access denied' });
    try {
        const user = await User.findById(req.params.id);
        user.developerStatus = 'approved';
        user.role = 'developer';
        await user.save();
        res.json({ success: true });
    } catch (err) { res.status(500).json({ message: 'Server error' }); }
});

router.put('/reject-developer/:id', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ message: 'Access denied' });
    try {
        const user = await User.findById(req.params.id);
        user.developerStatus = 'rejected';
        user.role = 'user';
        await user.save();
        res.json({ success: true });
    } catch (err) { res.status(500).json({ message: 'Server error' }); }
});

// 🆕 ডেভেলপার ডিলিট রিকোয়েস্ট লিস্ট
router.get('/deleted-developers', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ message: 'Access denied' });
    try {
        const users = await User.find({ role: 'developer', accountStatus: 'pending_deletion' }).select('-password');
        res.json({ users });
    } catch (err) { res.status(500).json({ message: 'Server error' }); }
});

// 🆕 ডেভেলপার সাসপেন্ড করা
router.put('/developer/suspend/:id', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ message: 'Access denied' });
    try {
        const { reason, days, suspensionReference } = req.body; 
        const suspensionEnd = new Date();
        suspensionEnd.setDate(suspensionEnd.getDate() + parseInt(days));

        await User.findByIdAndUpdate(req.params.id, { 
            accountStatus: 'suspended', 
            suspensionReason: reason, 
            suspensionEnd: suspensionEnd,
            suspensionReference: suspensionReference || 'none'
        });
        res.json({ success: true, message: 'Developer suspended' });
    } catch (err) { res.status(500).json({ message: 'Server error' }); }
});

// 🆕 ডেভেলপার আনসাসপেন্ড করা
router.put('/developer/unsuspend/:id', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ message: 'Access denied' });
    try {
        await User.findByIdAndUpdate(req.params.id, { 
            accountStatus: 'active', 
            suspensionReason: null, 
            suspensionEnd: null,
            suspensionReference: 'none'
        });
        res.json({ success: true, message: 'Developer activated' });
    } catch (err) { res.status(500).json({ message: 'Server error' }); }
});

// 🆕 ডেভেলপার ব্যান করা
router.put('/developer/ban/:id', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ message: 'Access denied' });
    try {
        await User.findByIdAndUpdate(req.params.id, { accountStatus: 'banned' });
        res.json({ success: true, message: 'Developer banned permanently' });
    } catch (err) { res.status(500).json({ message: 'Server error' }); }
});

// 🆕 সাসপেন্ডেড ডেভেলপার লিস্ট
router.get('/suspended-developers', auth, async (req, res) => {
    if (!['admin', 'moderator'].includes(req.user.role)) return res.status(403).json({ message: 'Access denied' });
    try {
        const users = await User.find({ role: 'developer', accountStatus: 'suspended' }).select('-password');
        res.json({ users });
    } catch (err) { res.status(500).json({ message: 'Server error' }); }
});

// 🆕 ডেভেলপারের সম্পূর্ণ ডিটেইলস এবং তার অ্যাপের লিস্ট
router.get('/developer/:id', auth, async (req, res) => {
    if (!['admin', 'moderator'].includes(req.user.role)) return res.status(403).json({ message: 'Access denied' });
    try {
        const user = await User.findById(req.params.id).select('-password');
        if (!user) return res.status(404).json({ message: 'Developer not found' });

        // ডেভেলপারের আপলোড করা অ্যাপগুলো খোঁজা
        const apps = await App.find({ uploadedBy: user._id }).select('name status version createdAt');
        
        res.json({ user, apps });
    } catch (err) { 
        console.error(err);
        res.status(500).json({ message: 'Server error' }); 
    }
});

// ৪. রিপোর্ট মডারেশন
router.get('/reports', auth, async (req, res) => {
    if (!['admin', 'moderator'].includes(req.user.role)) return res.status(403).json({ message: 'Access denied' });
    try {
        const reports = await Report.find({ status: 'pending' }).populate('reportedUserId', 'name email').populate('reportedBy', 'name');
        res.json({ reports });
    } catch (err) { res.status(500).json({ message: 'Server error' }); }
});

router.put('/reports/resolve/:id', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ message: 'Access denied' });
    try {
        await Report.findByIdAndUpdate(req.params.id, { status: 'resolved' });
        res.json({ success: true });
    } catch (err) { res.status(500).json({ message: 'Server error' }); }
});

// 🆕 অ্যাপ হাইড করা (রিপোর্ট খেলে সাময়িকভাবে লুকানো)
router.put('/app/hide/:id', auth, async (req, res) => {
    if (!['admin', 'moderator'].includes(req.user.role)) return res.status(403).json({ message: 'Access denied' });
    try {
        await App.findByIdAndUpdate(req.params.id, { status: 'hidden' });
        res.json({ success: true, message: 'App hidden temporarily' });
    } catch (err) { res.status(500).json({ message: 'Server error' }); }
});

// ৫. এড স্টোর ম্যানেজমেন্ট
router.post('/ads/create', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ message: 'Access denied' });
    try {
        const { title, description, imageUrl, targetUrl, budget } = req.body;
        const ad = new Ad({ title, description, imageUrl, targetUrl, budget, status: 'active' });
        await ad.save();
        res.json({ success: true, ad });
    } catch (err) { res.status(500).json({ message: 'Server error' }); }
});

router.get('/ads', auth, async (req, res) => {
    if (!['admin', 'moderator'].includes(req.user.role)) return res.status(403).json({ message: 'Access denied' });
    try {
        const ads = await Ad.find().populate('developerId', 'name');
        res.json({ ads });
    } catch (err) { res.status(500).json({ message: 'Server error' }); }
});

// ৬. পিন এবং পাসওয়ার্ড চেঞ্জ
router.post('/change-password', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ message: 'Access denied' });
    try {
        const { oldPassword, newPassword } = req.body;
        const user = await User.findById(req.user._id);
        const isMatch = await user.comparePassword(oldPassword);
        if (!isMatch) return res.status(400).json({ message: 'Current password incorrect' });
        user.password = newPassword;
        await user.save();
        res.json({ success: true });
    } catch (err) { res.status(500).json({ message: 'Server error' }); }
});

router.post('/update-pin', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ message: 'Access denied' });
    try {
        const { oldPin, newPin } = req.body;
        const user = await User.findById(req.user._id);
        // এখানে bcrypt compare করা উচিত, তবে আপাতত স্ট্রিং হিসেবে চেক করা হলো
        if (user.securityPin !== oldPin) return res.status(400).json({ message: 'Current PIN incorrect' }); 
        user.securityPin = newPin;
        await user.save();
        res.json({ success: true });
    } catch (err) { res.status(500).json({ message: 'Server error' }); }
});

module.exports = router;