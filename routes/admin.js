const express = require('express');
const router = express.Router();
const User = require('../models/User');
const App = require('../models/App');
const Ad = require('../models/Ad');
const Report = require('../models/Report');
const Transaction = require('../models/Transaction');
const auth = require('../middleware/auth');
const bcrypt = require('bcryptjs');
const AuditLog = require('../models/AuditLog');
const nodemailer = require('nodemailer');

// 🆕 ইমেইল পাঠানোর সেটআপ
const transporter = nodemailer.createTransport({
    host: process.env.EMAIL_HOST,
    port: parseInt(process.env.EMAIL_PORT, 10),
    secure: false,
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
    }
});

// 🆕 লগ সেভ করার হেল্পার ফাংশন
async function logAdminAction(req, action, targetId, details) {
    try {
        await AuditLog.create({
            adminId: req.user._id,
            adminName: req.user.name,
            action: action,
            targetId: targetId,
            details: details
        });
    } catch (err) {
        console.error("Audit Log Error:", err);
    }
}

// 🆕 সাব-অ্যাডমিনকে মেইল পাঠানোর ফাংশন
async function sendSubAdminEmail(email, name, action, reason) {
    try {
        await transporter.sendMail({
            from: process.env.EMAIL_FROM,
            to: email,
            subject: `DSBD Store - Sub-Admin Account Update`,
            html: `
                <div style="font-family: sans-serif; padding: 20px;">
                    <h2 style="color: #2563eb;">Hello ${name},</h2>
                    <p>Your Sub-Admin account has been updated by the Super Admin.</p>
                    <p><b>Action Taken:</b> ${action}</p>
                    <p><b>Reason:</b> ${reason || 'Administrative decision'}</p>
                    <p style="color: #64748b; font-size: 12px; margin-top: 20px;">If you believe this is a mistake, please contact support.</p>
                </div>
            `
        });
    } catch (err) { console.error("Email error:", err); }
}

// ১. ড্যাশবোর্ড
router.get('/stats', auth, async (req, res) => {
    try {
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
        const users = await User.find({ 
            role: 'user', 
            $or: [
                { accountStatus: 'active' },
                { accountStatus: { $exists: false } },
                { accountStatus: null }
            ]
        }).select('-password');
        res.json({ users });
    } catch (err) { 
        console.error(err);
        res.status(500).json({ message: 'Server error' }); 
    }
});

router.get('/deleted-requests', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ message: 'Access denied' });
    try {
        const users = await User.find({ role: 'user', accountStatus: 'pending_deletion' }).select('-password');
        res.json({ users });
    } catch (err) { res.status(500).json({ message: 'Server error' }); }
});

router.get('/suspended-users', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ message: 'Access denied' });
    try {
        const users = await User.find({ role: 'user', accountStatus: 'suspended' }).select('-password');
        res.json({ users });
    } catch (err) { res.status(500).json({ message: 'Server error' }); }
});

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

        await logAdminAction(req, 'SUSPEND_USER', req.params.id, `Reason: ${reason}, Days: ${days}`);
        
        res.json({ success: true, message: 'User suspended successfully' });
    } catch (err) { 
        console.error(err);
        res.status(500).json({ message: 'Server error' }); 
    }
});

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

router.put('/user/ban/:id', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ message: 'Access denied' });
    try {
        await User.findByIdAndUpdate(req.params.id, { accountStatus: 'banned' });
        await logAdminAction(req, 'BAN_USER', req.params.id, 'Permanent Ban');
        res.json({ success: true, message: 'User banned permanently' });
    } catch (err) { 
        console.error(err);
        res.status(500).json({ message: 'Server error' }); 
    }
});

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

// ৩. সাব-অ্যাডমিন ম্যানেজমেন্ট
router.post('/create-subadmin', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ message: 'Only Super Admin can create Sub-Admins' });
    try {
        const { name, email, password, role, pin } = req.body; 
        const existing = await User.findOne({ email });
        if (existing) return res.status(400).json({ message: 'Email already exists' });
        
        const user = new User({ name, email, password, role, isSubAdmin: true });
        if (pin) {
            user.securityPin = pin;
            user.isPinSet = true;
        }
        await user.save();
        
        await logAdminAction(req, 'CREATE_SUBADMIN', user._id, `Role: ${role}`);
        res.json({ success: true, message: 'Sub-Admin created successfully' });
    } catch (err) { res.status(500).json({ message: 'Server error' }); }
});

router.get('/sub-admins', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ message: 'Access denied' });
    try {
        const subAdmins = await User.find({ isSubAdmin: true }).select('-password');
        res.json({ subAdmins });
    } catch (err) { res.status(500).json({ message: 'Server error' }); }
});

router.put('/sub-admin/:id', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ message: 'Access denied' });
    try {
        const { name, role, isDisabled, reason } = req.body;
        const updateData = {};
        if (name) updateData.name = name;
        if (role) updateData.role = role;
        if (isDisabled !== undefined) updateData.accountStatus = isDisabled ? 'suspended' : 'active';
        
        const targetUser = await User.findById(req.params.id);
        await User.findByIdAndUpdate(req.params.id, updateData);
        
        if (reason) {
            let action = isDisabled !== undefined ? (isDisabled ? 'Account Disabled' : 'Account Enabled') : 'Profile Updated';
            await sendSubAdminEmail(targetUser.email, targetUser.name, action, reason);
        }
        
        res.json({ success: true, message: 'Sub-Admin updated' });
    } catch (err) { res.status(500).json({ message: 'Server error' }); }
});

router.delete('/sub-admin/:id', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ message: 'Access denied' });
    try {
        const { reason } = req.body;
        const targetUser = await User.findById(req.params.id);
        
        if (targetUser) {
            await User.findByIdAndDelete(req.params.id);
            await sendSubAdminEmail(targetUser.email, targetUser.name, 'Account Deleted', reason || 'Administrative decision');
        }
        
        res.json({ success: true, message: 'Sub-Admin removed' });
    } catch (err) { res.status(500).json({ message: 'Server error' }); }
});

// ৪. ডেভেলপার ম্যানেজমেন্ট (বাকি অংশ আগের মতোই থাকবে)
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
        const users = await User.find({ role: 'developer', isSubAdmin: false, accountStatus: 'active' }).select('-password');
        res.json({ users });
    } catch (err) { res.status(500).json({ message: 'Server error' }); }
});

router.put('/approve-developer/:id', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ message: 'Access denied' });
    try {
        const user = await User.findById(req.params.id);
        if (!user) return res.status(404).json({ message: 'User not found' });

        user.developerStatus = 'approved';
        user.role = 'developer';
        user.isVerified = true;           // 🆕
        user.accountStatus = 'active';    // 🆕
        if (user.paymentMethod && user.paymentMethod !== 'free') {
            user.isPaid = true;           // 🆕
        }
        await user.save();
        
        await logAdminAction(req, 'APPROVE_DEVELOPER', user._id, 'Developer Approved');
        res.json({ success: true });
    } catch (err) { 
        console.error(err);
        res.status(500).json({ message: 'Server error' }); 
    }
});

router.put('/reject-developer/:id', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ message: 'Access denied' });
    try {
        const user = await User.findById(req.params.id);
        user.developerStatus = 'rejected';
        user.role = 'user';
        await user.save();
        await logAdminAction(req, 'REJECT_DEVELOPER', user._id, 'Developer Rejected');
        res.json({ success: true });
    } catch (err) { res.status(500).json({ message: 'Server error' }); }
});

router.get('/deleted-developers', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ message: 'Access denied' });
    try {
        const users = await User.find({ role: 'developer', accountStatus: 'pending_deletion' }).select('-password');
        res.json({ users });
    } catch (err) { res.status(500).json({ message: 'Server error' }); }
});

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
        
        await logAdminAction(req, 'SUSPEND_DEVELOPER', req.params.id, `Reason: ${reason}, Days: ${days}`);
        res.json({ success: true, message: 'Developer suspended' });
    } catch (err) { res.status(500).json({ message: 'Server error' }); }
});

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

router.put('/developer/ban/:id', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ message: 'Access denied' });
    try {
        await User.findByIdAndUpdate(req.params.id, { accountStatus: 'banned' });
        await logAdminAction(req, 'BAN_DEVELOPER', req.params.id, 'Permanent Ban');
        res.json({ success: true, message: 'Developer banned permanently' });
    } catch (err) { res.status(500).json({ message: 'Server error' }); }
});

router.get('/suspended-developers', auth, async (req, res) => {
    if (!['admin', 'moderator'].includes(req.user.role)) return res.status(403).json({ message: 'Access denied' });
    try {
        const users = await User.find({ role: 'developer', accountStatus: 'suspended' }).select('-password');
        res.json({ users });
    } catch (err) { res.status(500).json({ message: 'Server error' }); }
});

router.get('/developer/:id', auth, async (req, res) => {
    if (!['admin', 'moderator'].includes(req.user.role)) return res.status(403).json({ message: 'Access denied' });
    try {
        const user = await User.findById(req.params.id).select('-password');
        if (!user) return res.status(404).json({ message: 'Developer not found' });
        const apps = await App.find({ uploadedBy: user._id }).select('name status version createdAt');
        res.json({ user, apps });
    } catch (err) { 
        console.error(err);
        res.status(500).json({ message: 'Server error' }); 
    }
});

// ৫. রিপোর্ট, অ্যাড, লগস, সেটিংস (আগের মতোই)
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

// --- App Management Routes ---

// অ্যাপ অ্যাপ্রুভ করা
router.put('/app/approve/:id', auth, async (req, res) => {
    if (!['admin', 'moderator'].includes(req.user.role)) return res.status(403).json({ message: 'Access denied' });
    try {
        await App.findByIdAndUpdate(req.params.id, { status: 'approved' });
        await logAdminAction(req, 'APPROVE_APP', req.params.id, 'App approved');
        res.json({ success: true, message: 'App approved successfully' });
    } catch (err) { res.status(500).json({ message: 'Server error' }); }
});

// অ্যাপ রিজেক্ট করা (কারণসহ)
router.put('/app/reject/:id', auth, async (req, res) => {
    if (!['admin', 'moderator'].includes(req.user.role)) return res.status(403).json({ message: 'Access denied' });
    try {
        const { reason } = req.body;
        await App.findByIdAndUpdate(req.params.id, { status: 'rejected' });
        await logAdminAction(req, 'REJECT_APP', req.params.id, `Reason: ${reason || 'N/A'}`);
        res.json({ success: true, message: 'App rejected' });
    } catch (err) { res.status(500).json({ message: 'Server error' }); }
});


// অ্যাপ হাইড করা (কারণসহ)
router.put('/app/hide/:id', auth, async (req, res) => {
    if (!['admin', 'moderator'].includes(req.user.role)) return res.status(403).json({ message: 'Access denied' });
    try {
        const { reason } = req.body;
        if(!reason) return res.status(400).json({ message: 'Reason is required to hide an app' });

        await App.findByIdAndUpdate(req.params.id, { status: 'hidden', hideReason: reason });
        await logAdminAction(req, 'HIDE_APP', req.params.id, `Reason: ${reason}`);
        res.json({ success: true, message: 'App hidden successfully' });
    } catch (err) { res.status(500).json({ message: 'Server error' }); }
});

// ডিলিটেশনে থাকা ডেভেলপারদের অ্যাপগুলো আনার রাউট
router.get('/apps/pending-deletion', auth, async (req, res) => {
    if (!['admin', 'moderator'].includes(req.user.role)) return res.status(403).json({ message: 'Access denied' });
    try {
        // যেসব ডেভেলপার pending_deletion স্ট্যাটাসে আছে তাদের খুঁজে বের করা
        const pendingDevs = await User.find({ role: 'developer', accountStatus: 'pending_deletion' }).select('_id');
        const devIds = pendingDevs.map(dev => dev._id);
        
        // তাদের আপলোড করা অ্যাপগুলো আনা
        const apps = await App.find({ uploadedBy: { $in: devIds } }).populate('uploadedBy', 'name email');
        res.json({ apps });
    } catch (err) { res.status(500).json({ message: 'Server error' }); }
});

// অ্যাপ পার্মানেন্টলি ডিলিট করা
router.delete('/app/delete/:id', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ message: 'Only Admin can delete apps' });
    try {
        await App.findByIdAndDelete(req.params.id);
        await logAdminAction(req, 'DELETE_APP', req.params.id, 'App deleted permanently');
        res.json({ success: true, message: 'App deleted' });
    } catch (err) { res.status(500).json({ message: 'Server error' }); }
});


router.post('/ads/create', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ message: 'Access denied' });
    try {
        const { title, description, imageUrl, targetUrl, budget } = req.body;
        const ad = new Ad({ title, description, imageUrl, targetUrl, budget, status: 'active' });
        await ad.save();
        await logAdminAction(req, 'CREATE_AD', ad._id, `Title: ${title}`);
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

router.get('/audit-logs', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ message: 'Access denied' });
    try {
        const logs = await AuditLog.find().sort({ createdAt: -1 }).limit(100);
        res.json({ logs });
    } catch (err) { res.status(500).json({ message: 'Server error' }); }
});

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
        if (user.securityPin !== oldPin) return res.status(400).json({ message: 'Current PIN incorrect' }); 
        user.securityPin = newPin;
        await user.save();
        res.json({ success: true });
    } catch (err) { res.status(500).json({ message: 'Server error' }); }
});

module.exports = router;