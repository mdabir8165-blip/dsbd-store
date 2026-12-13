const express = require('express');
const jwt = require('jsonwebtoken');
const nodemailer = require('nodemailer');
const User = require('../models/User');
const auth = require('../middleware/auth');
const router = express.Router();

// Brevo SMTP transporter
const transporter = nodemailer.createTransport({
    host: process.env.EMAIL_HOST,
    port: parseInt(process.env.EMAIL_PORT, 10),
    secure: false,
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
    }
});

const generateToken = (userId) => {
    return jwt.sign({ id: userId }, process.env.JWT_SECRET, { expiresIn: '7d' });
};

const Settings = require('../models/Settings');

const multer = require('multer');
const { imageStorage } = require('../config/cloudinary');
const upload = multer({ storage: imageStorage });


// ১. রেজিস্টার
router.post('/register', async (req, res) => {
    try {
        const { name, email, password, role } = req.body;
        if (password.length < 6) return res.status(400).json({ message: 'Password must be at least 6 characters' });

                // 🆕 চেক করা হচ্ছে এই ইমেইলটি অ্যাডমিন কিনা
        const adminExists = await User.findOne({ email, role: { $in: ['admin', 'moderator', 'support'] } });
        if (adminExists) {
            return res.status(400).json({ message: 'This email is reserved for staff. Cannot register as a user.' });
        }
        
        const existing = await User.findOne({ email });
        if (existing) return res.status(400).json({ message: 'Email already registered' });

        
        const user = new User({ name, email, password, role: role || 'user' });
        await user.save();
        
        const token = generateToken(user._id);
        res.json({ token, user: { _id: user._id, name: user.name, email: user.email, role: user.role } });
    } catch (err) {
        res.status(500).json({ message: 'Registration failed' });
    }
});

// ২. লগইন
router.post('/login', async (req, res) => {
    try {
        const { email, password } = req.body;
        const user = await User.findOne({ email });
        if (!user) return res.status(400).json({ message: 'Invalid credentials' });

                // 🆕 অ্যাডমিন বা স্টাফ হলে সাধারণ অ্যাপে লগইন করতে পারবে না
        if (['admin', 'moderator', 'support'].includes(user.role)) {
            return res.status(403).json({ message: 'Staff accounts cannot log in to the user app. Please use the Admin Panel.' });
        }
        
        // 🆕 অ্যাকাউন্ট ব্লক চেক
        if (user.lockUntil && user.lockUntil > Date.now()) {
            const remainingTime = Math.ceil((user.lockUntil - Date.now()) / 60000);
            return res.status(403).json({ message: `Account locked. Try again in ${remainingTime} minutes.` });
        }

        const isMatch = await user.comparePassword(password); // 🆕 একবারই ডিক্লেয়ার হবে
        
        if (!isMatch) {
            // 🆕 ভুল পাসওয়ার্ড দিলে অ্যাটেম্পট বাড়াও
            user.loginAttempts += 1;
            if (user.loginAttempts >= 5) {
                user.lockUntil = new Date(Date.now() + 15 * 60 * 1000); // ১৫ মিনিট
                user.loginAttempts = 0; // রিসেট
            }
            await user.save();
            return res.status(400).json({ message: 'Invalid credentials' });
        }

    
              // 🆕 সফল লগইনে ডিলিট বাতিল এবং অ্যাটেম্পট রিসেট
        if (user.accountStatus === 'pending_deletion') {
            user.accountStatus = 'active';
            user.deletionScheduledAt = null;
            
            // 🆕 যদি ডেভেলপার হয়, তবে তার হাইড করা অ্যাপগুলো আবার Approved করে দাও
            if (user.role === 'developer') {
                const App = require('../models/App');
                await App.updateMany({ uploadedBy: user._id, status: 'hidden' }, { status: 'approved' });
            }
        }
        user.loginAttempts = 0;
        user.lockUntil = null;
        await user.save();

                // 🆕 অটো-আনসাসপেন্ড চেক
        if (user.accountStatus === 'suspended' && user.suspensionEnd < new Date()) {
            user.accountStatus = 'active';
            user.suspensionReason = null;
            user.suspensionEnd = null;
            await user.save();
        }
        
             // 🆕 সাসপেন্ড চেক
           if (user.accountStatus === 'suspended') {
            if (user.suspensionEnd && user.suspensionEnd < new Date()) {
                user.accountStatus = 'active';
                user.suspensionReason = null;
                user.suspensionEnd = null;
                await user.save();
            } else {
                const timeLeft = user.suspensionEnd ? `Suspended until: ${user.suspensionEnd.toLocaleDateString()}` : '';
                            return res.status(403).json({ 
                    status: 'suspended',
                    code: 'ACCOUNT_SUSPENDED',
                    message: `Account Suspended. Reason: ${user.suspensionReason || 'Violation of terms'}`,
                    suspensionEnd: user.suspensionEnd ? user.suspensionEnd.toISOString() : null,
                    suspensionReference: user.suspensionReference || 'none'
                });
            }
        }
        
        const token = generateToken(user._id);
        res.json({ token, user: { _id: user._id, name: user.name, email: user.email, role: user.role, isVerified: user.isVerified || false, developerStatus: user.developerStatus || 'none' } });
    } catch (err) {
        res.status(500).json({ message: 'Login failed' });
    }
});


// ৩. পাসওয়ার্ড পরিবর্তন (লগইন থাকা অবস্থায়)
router.post('/change-password', auth, async (req, res) => {
    try {
        const { oldPassword, newPassword } = req.body;
        if (newPassword.length < 6) return res.status(400).json({ message: 'New password must be at least 6 characters' });
        
        const user = await User.findById(req.user._id);
        const isMatch = await user.comparePassword(oldPassword);
        if (!isMatch) return res.status(400).json({ message: 'Current password is incorrect' });
        
        user.password = newPassword;
        await user.save();
        
        res.json({ success: true, message: 'Password changed successfully' });
    } catch (err) {
        res.status(500).json({ message: 'Change password failed' });
    }
});

// ৪. পাসওয়ার্ড ভুলে গেলে OTP পাঠানো (Brevo দিয়ে)
router.post('/forgot-password', async (req, res) => {
    try {
        const { email } = req.body;
        const user = await User.findOne({ email });
        
        // সিকিউরিটি: ইউজার না থাকলেও একই রেসপন্স
        if (!user) return res.json({ success: true, message: 'If this email exists, an OTP has been sent.' });
        
        const otp = Math.floor(100000 + Math.random() * 900000).toString();
        user.resetOtp = otp;
        user.resetOtpExpiry = new Date(Date.now() + 10 * 60 * 1000); // ১০ মিনিট
        await user.save();
        
        // Brevo দিয়ে ইমেইল
        await transporter.sendMail({
            from: process.env.EMAIL_FROM,
            to: email,
            subject: 'DSBD Store - Password Reset OTP',
            html: `
                <div style="font-family: sans-serif; max-width: 500px; margin: 0 auto; padding: 20px;">
                    <h2 style="color: #1a73e8;">DSBD Store</h2>
                    <p>Your password reset OTP is:</p>
                    <h1 style="background: #f1f3f4; padding: 15px; text-align: center; letter-spacing: 5px; border-radius: 8px;">${otp}</h1>
                    <p>This OTP will expire in 10 minutes.</p>
                    <p style="color: #5f6368; font-size: 12px;">If you didn't request this, please ignore this email.</p>
                </div>
            `
        });
        
        res.json({ success: true, message: 'If this email exists, an OTP has been sent.' });
    } catch (err) {
        console.error('Forgot password error:', err.message);
        res.status(500).json({ message: 'Failed to send email' });
    }
});

// ৫. OTP ভেরিফাই এবং পাসওয়ার্ড রিসেট
router.post('/reset-password', async (req, res) => {
    try {
        const { email, otp, newPassword } = req.body;
        if (newPassword.length < 6) return res.status(400).json({ message: 'Password must be at least 6 characters' });
        
        const user = await User.findOne({ email });
        if (!user || user.resetOtp !== otp || new Date(user.resetOtpExpiry) < new Date()) {
            return res.status(400).json({ message: 'Invalid or expired OTP' });
        }
        
        user.password = newPassword;
        user.resetOtp = null;
        user.resetOtpExpiry = null;
        await user.save();
        
        res.json({ success: true, message: 'Password reset successfully' });
    } catch (err) {
        res.status(500).json({ message: 'Reset failed' });
    }
});


// অ্যাডমিন এবং সাব-অ্যাডমিন লগইন
router.post('/admin-login', async (req, res) => {
    try {
        const { email, password } = req.body;
        const user = await User.findOne({ email });
        
        if (!user) return res.status(400).json({ message: 'Invalid credentials' });
        
        const isMatch = await user.comparePassword(password);
        if (!isMatch) return res.status(400).json({ message: 'Invalid credentials' });
        
        // 🆕 শুধু admin, moderator, support রোল হলেই ঢুকতে দেবে
        if (!['admin', 'moderator', 'support'].includes(user.role)) {
            return res.status(403).json({ message: 'Access Denied: Not a staff member' });
        }
        
        const token = generateToken(user._id);
        res.json({ token, user: { _id: user._id, name: user.name, email: user.email, role: user.role, isSubAdmin: user.isSubAdmin } });
    } catch (err) {
        res.status(500).json({ message: 'Admin login failed' });
    }
});

// 🚨 অ্যাডমিন ভেরিফাই রাউট (এটা ছাড়া প্যানেল লোড হবে না)
router.get('/admin/verify', auth, (req, res) => {
    // 🆕 admin, moderator, support সবাই ঢুকতে পারবে
    if (req.user && ['admin', 'moderator', 'support'].includes(req.user.role)) {
        res.json({ success: true, role: req.user.role });
    } else {
        res.status(403).json({ success: false, message: 'Access denied' });
    }
});

// 🆕 ইউজার স্ট্যাটাস চেক (সাসপেন্ড বা ব্যান হলে 403 দেবে)
router.get('/verify', auth, async (req, res) => {
    try {
        const user = await User.findById(req.user._id);
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        // 🆕 সাসপেন্ড চেক
        if (user.accountStatus === 'suspended') {
            if (user.suspensionEnd && user.suspensionEnd < new Date()) {
                // সময় শেষ, অটো আনসাসপেন্ড
                user.accountStatus = 'active';
                user.suspensionReason = null;
                user.suspensionEnd = null;
                user.suspensionReference = 'none';
                await user.save();
            } else {
                // 🆕 সম্পূর্ণ ডাটা পাঠানো
                return res.status(403).json({ 
                    status: 'suspended',
                    code: 'ACCOUNT_SUSPENDED',
                    message: `Account Suspended. Reason: ${user.suspensionReason || 'Violation of terms'}`,
                    suspensionEnd: user.suspensionEnd ? user.suspensionEnd.toISOString() : null,
                    suspensionReference: user.suspensionReference || 'none'
                });
            }
        }

        if (user.accountStatus === 'banned') {
            return res.status(403).json({ code: 'ACCOUNT_BANNED', status: 'banned', message: 'Your account is permanently banned.' });
        }

                res.json({ success: true, user: { 
            role: user.role,
            isVerified: user.isVerified || false,
            developerStatus: user.developerStatus || 'none',
            accountStatus: user.accountStatus || 'active'
        } });
    } catch (err) {
        console.error('Verify error:', err);
        return res.status(401).json({ message: 'Invalid token' });
    }
});


// 🆕 সাসপেন্ড নোটিশ সরাসরি ডাটাবেস থেকে আনা
router.get('/suspension-notice', auth, async (req, res) => {
    try {
        res.set("Cache-Control", "no-store");
        const user = await User.findById(req.user._id)
            .select("accountStatus suspensionReason suspensionEnd suspensionReference")
            .lean();

        if (!user) {
            return res.status(404).json({ ok: false, message: "User not found" });
        }
        
        // যদি সাসপেন্ড না থাকে, তবে ২০৪ (No Content) পাঠাও
        if (user.accountStatus !== 'suspended') {
            return res.status(204).end();
        }

        return res.status(200).json({
            ok: true,
            notice: {
                code: "ACCOUNT_SUSPENDED",
                status: "suspended",
                message: user.suspensionReason || "Your account has been suspended.",
                suspensionEnd: user.suspensionEnd || null,
                suspensionReference: user.suspensionReference || null
            }
        });
    } catch (error) {
        console.error("Suspension notice error:", error);
        return res.status(500).json({ ok: false, message: "Unable to load suspension notice" });
    }
});

// ইউজার লিস্ট দেখার জন্য (অ্যাডমিন)
router.get('/admin/all-users', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ message: 'Access denied' });
    try {
        const users = await User.find().select('-password');
        res.json({ users });
    } catch (err) { res.status(500).json({ message: 'Server error' }); }
});


// ১. পিন ভেরিফাই করা
router.post('/verify-pin', auth, async (req, res) => {
    try {
        const { pin } = req.body;
        const user = await User.findById(req.user._id);
        
        if (!user.isPinSet) {
            return res.status(400).json({ success: false, message: 'PIN not set up yet' });
        }
        
        const isMatch = await user.comparePin(pin);
        if (!isMatch) {
            return res.status(401).json({ success: false, message: 'Invalid PIN' });
        }
        
        res.json({ success: true, message: 'PIN verified' });
    } catch (err) { 
        console.error("Pin verify error:", err);
        res.status(500).json({ message: 'Server error' }); 
    }
});

// ২. পিন সেট করা (প্রথমবার)
router.post('/set-pin', auth, async (req, res) => {
    try {
        const { pin } = req.body;
        if (!pin || pin.length !== 8) return res.status(400).json({ message: 'PIN must be 8 digits' });
        
        const user = await User.findById(req.user._id);
        if (user.isPinSet) return res.status(400).json({ message: 'PIN already set.' });
        
        // পিন হ্যাশ করে সেভ হবে (User.js-এ pre-save হুক থাকলে)
        user.securityPin = pin;
        user.isPinSet = true;
        await user.save();
        
        res.json({ success: true, message: 'PIN set successfully' });
    } catch (err) { 
        console.error("Pin set error:", err);
        res.status(500).json({ message: 'Server error' }); 
    }
});


        


// ৩. পিন পরিবর্তন করা (পাসওয়ার্ড চেঞ্জের সাথে)
router.post('/update-pin', auth, async (req, res) => {
    try {
        const { oldPin, newPin } = req.body;
        if (!newPin || newPin.length !== 8) return res.status(400).json({ message: 'New PIN must be 8 digits' });
        
        const user = await User.findById(req.user._id);
        const isMatch = await user.comparePin(oldPin);
        if (!isMatch) return res.status(400).json({ message: 'Current PIN is incorrect' });
        
        user.securityPin = newPin;
        await user.save();
        res.json({ success: true, message: 'PIN updated successfully' });
    } catch (err) { res.status(500).json({ message: 'Server error' }); }
});

// 🆕 ইউজারকে ডেভেলপার হিসেবে আপগ্রেড করা
router.post('/upgrade-developer', auth, async (req, res) => {
    try {
        const user = await User.findById(req.user._id);
        if (!user) return res.status(404).json({ message: 'User not found' });
        
        user.role = 'developer'; // ডাটাবেসে রোল চেঞ্জ
        user.isVerified = false; // এডমিন অ্যাপ্রুভালের অপেক্ষায়
        await user.save();
        
        res.json({ success: true, message: 'Account upgraded to developer successfully!' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server error' });
    }
});

// 🆕 ১. ডেভেলপার অ্যাপ্লিকেশন সাবমিট (TrxID + Screenshot সহ)
router.post('/apply-developer', auth, upload.single('paymentScreenshot'), async (req, res) => {
    try {
        const { developerType, legalName, companyName, website, supportEmail, description, transactionId, paymentMethod } = req.body;
        const user = await User.findById(req.user._id);
        
        if (user.developerStatus === 'pending' || user.developerStatus === 'approved') {
            return res.status(400).json({ message: 'Application already pending or approved.' });
        }

        // 🆕 সেটিংস দেখে ফ্রি না পেইড ঠিক করা
        let settings = await Settings.findOne();
        if (!settings) settings = new Settings();
        const isFree = settings.developerRegistrationFree;
        const feeAmount = settings.developerRegistrationFee || 500;

        // 🆕 ফ্রি না হলে TrxID + স্ক্রিনশট বাধ্যতামূলক
        if (!isFree) {
            if (!transactionId || !transactionId.trim()) {
                return res.status(400).json({ message: 'Transaction ID is required.' });
            }
            if (!req.file) {
                return res.status(400).json({ message: 'Payment screenshot is required.' });
            }
        }

        user.developerStatus = 'pending';
        user.developerType = developerType || 'personal';
                user.legalName = legalName || '';
        user.developerProfile = { companyName, website, supportEmail, description };
        user.isVerified = false;

        // 🆕 পেমেন্ট প্রুফ সেভ
        if (isFree) {
            user.isPaid = false;
            user.paymentMethod = 'free';
            user.paymentAmount = 0;
            user.transactionId = '';
            user.paymentScreenshot = '';
        } else {
            user.isPaid = false; // অ্যাডমিন অ্যাপ্রুভ করলে true হবে
            user.paymentMethod = paymentMethod || settings.activePaymentMethod || 'bkash';
            user.paymentAmount = feeAmount;
            user.transactionId = transactionId.trim();
            user.paymentScreenshot = req.file.path; // Cloudinary URL
            user.paymentSubmittedAt = new Date();
        }
        
        await user.save();
        res.json({ success: true, message: 'Developer application submitted. Pending Admin approval.' });
    } catch (err) {
        console.error('Apply developer error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// 🆕 ২. অ্যাডমিন ডেভেলপার অ্যাপ্লিকেশন অ্যাপ্রুভ করা
router.put('/admin/approve-developer/:id', auth, async (req, res) => {
    try {
        if (req.user.role !== 'admin') return res.status(403).json({ message: 'Access denied' });
        
        const user = await User.findById(req.params.id);
        if (!user) return res.status(404).json({ message: 'User not found' });

        user.developerStatus = 'approved';
        user.role = 'developer';           // 🆕 রোল আপডেট
        user.isVerified = true;            // 🆕 ভেরিফিকেশন স্ট্যাটাস
        user.accountStatus = 'active';     // 🆕 এক্টিভ
        if (user.paymentMethod && user.paymentMethod !== 'free') {
            user.isPaid = true;            // 🆕 পেমেন্ট ভেরিফায়েড
        }
        await user.save();

        res.json({ success: true, message: 'Developer approved successfully.' });
    } catch (err) {
        res.status(500).json({ message: 'Server error' });
    }
});

// 🆕 ৩. অ্যাডমিন ডেভেলপার রিজেক্ট করা
router.put('/admin/reject-developer/:id', auth, async (req, res) => {
    try {
        if (req.user.role !== 'admin') return res.status(403).json({ message: 'Access denied' });
        
        const user = await User.findById(req.params.id);
        user.developerStatus = 'rejected';
        user.role = 'user'; // আবার সাধারণ ইউজার
        await user.save();

        res.json({ success: true, message: 'Developer rejected.' });
    } catch (err) {
        res.status(500).json({ message: 'Server error' });
    }
});

// 🆕 ৪. অ্যাডমিন পেন্ডিং ডেভেলপার লিস্ট দেখার জন্য
router.get('/admin/pending-developers', auth, async (req, res) => {
    try {
        if (req.user.role !== 'admin') return res.status(403).json({ message: 'Access denied' });
        const users = await User.find({ developerStatus: 'pending' }).select('-password');
        res.json({ users });
    } catch (err) {
        res.status(500).json({ message: 'Server error' });
    }
});


// 🆕 ১. ডিলিট রিকোয়েস্ট পাঠানো (৩০ দিনের গ্রেস পিরিয়ড)
router.post('/request-delete', auth, async (req, res) => {
    try {
        const user = await User.findById(req.user._id);
        const App = require('../models/App'); // 🆕 অ্যাপ মডেল রিকোয়ার করা হলো
        
        // ৩০ দিন পরের ডেট সেট করা
        const deletionDate = new Date();
        deletionDate.setDate(deletionDate.getDate() + 30);
        
        // 🆕 ডেভেলপার হলে তার অ্যাপগুলো হাইড করে দাও (ডিলিট করে না)
        if (user.role === 'developer') {
            await App.updateMany({ uploadedBy: user._id }, { status: 'hidden' });
        }

        user.accountStatus = 'pending_deletion';
        user.deletionScheduledAt = deletionDate;
        await user.save();

        res.json({ success: true, message: 'Account scheduled for deletion in 30 days.', deletionDate });
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server error' });
    }
});

// 🆕 ২. ডিলিট বাতিল করা (লগইন করলে অটোমেটিক হবে)
router.post('/cancel-delete', auth, async (req, res) => {
    try {
        const user = await User.findById(req.user._id);
        if (user.accountStatus === 'pending_deletion') {
            user.accountStatus = 'active';
            user.deletionScheduledAt = null;
            await user.save();
        }
        res.json({ success: true, message: 'Account deletion cancelled.' });
    } catch (err) {
        res.status(500).json({ message: 'Server error' });
    }
});

module.exports = router;