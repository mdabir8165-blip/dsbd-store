const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true, lowercase: true },
    loginAttempts: { type: Number, default: 0 },
    lockUntil: { type: Date, default: null },
    password: { type: String, required: true },
    role: { type: String, enum: ['user', 'developer', 'admin', 'moderator', 'support'], default: 'user' },
        accountStatus: { type: String, enum: ['active', 'pending_deletion', 'suspended', 'banned'], default: 'active' },
    deletionScheduledAt: { type: Date, default: null },
    suspensionReason: { type: String, default: null }, // 🆕 কেন ব্যান করা হলো
        suspensionReference: { type: String, enum: ['none', 'community_guidelines', 'terms_conditions'], default: 'none' },
    suspensionEnd: { type: Date, default: null },
    suspensionMessage: { type: String, default: null }, // 🆕 ইউজারকে কী মেসেজ দেওয়া হবে
    isSubAdmin: { type: Boolean, default: false }, // 🆕 সাব-অ্যাডমিন কি না
    securityPin: { type: String, default: null },
    isPinSet: { type: Boolean, default: false },
    avatarUrl: { type: String, default: '' },
    
    // 🆕 ডেভেলপার স্ট্যাটাস এবং প্রোফাইল ফিল্ড
    developerStatus: { type: String, enum: ['none', 'pending', 'approved', 'rejected', 'suspended'], default: 'none' },
    developerType: { type: String, enum: ['personal', 'organization'], default: 'personal' },
                // 🆕 ডেভেলপার ম্যানুয়াল পেমেন্ট প্রুফ
    isPaid: { type: Boolean, default: false },
    transactionId: { type: String, default: '' },
    paymentScreenshot: { type: String, default: '' }, // Cloudinary URL
    paymentMethod: { type: String, enum: ['bkash', 'nagad', 'free', 'none'], default: 'none' },
    paymentAmount: { type: Number, default: 0 },
    paymentSubmittedAt: { type: Date, default: null },
    isVerified: { type: Boolean, default: false }, // 🆕 অ্যাডমিন অ্যাপ্রুভাল ট্র্যাকিং
      legalName: { type: String, default: '' },
    developerProfile: {
        companyName: { type: String, default: '' },
        website: { type: String, default: '' },
        supportEmail: { type: String, default: '' },
        description: { type: String, default: '' }

    },
    
    // 🆕 টিম ম্যানেজমেন্টের জন্য ফিল্ড
    teamMembers: [{
        userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        role: { type: String, enum: ['admin', 'release_manager', 'analyst', 'support'] }
    }],

    resetOtp: { type: String, default: null },
    resetOtpExpiry: { type: Date, default: null },
    createdAt: { type: Date, default: Date.now }
});

// পাসওয়ার্ড হ্যাশিং (সেভ হওয়ার আগে)
userSchema.pre('save', async function () {
    if (!this.isModified('password')) return;
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
});

// পাসওয়ার্ড চেক করার মেথড
userSchema.methods.comparePassword = async function (candidatePassword) {
    return await bcrypt.compare(candidatePassword, this.password);
};

userSchema.methods.comparePin = async function (candidatePin) {
    if (!this.securityPin) return false;
    return await bcrypt.compare(candidatePin, this.securityPin);
};

module.exports = mongoose.model('User', userSchema);