const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true, lowercase: true },
    password: { type: String, required: true },
    role: { type: String, enum: ['user', 'developer', 'admin'], default: 'user' },
    avatarUrl: { type: String, default: '' }, // 👈 এই লাইনটা নতুন যোগ করো
    resetOtp: { type: String, default: null },
     securityPin: { type: String, default: null }, // ৮ ডিজিটের পিন সেভ হবে
    isPinSet: { type: Boolean, default: false }, // পিন সেট করা আছে কিনা
    resetOtpExpiry: { type: Date, default: null },
    createdAt: { type: Date, default: Date.now },
    isVerified: { type: Boolean, default: false }
});

userSchema.pre('save', async function () {
    if (!this.isModified('password')) return;
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
});

userSchema.methods.comparePassword = async function (candidatePassword) {
    return await bcrypt.compare(candidatePassword, this.password);
};

userSchema.pre('save', async function () {
    if (!this.isModified('securityPin') || !this.securityPin) return;
    const salt = await bcrypt.genSalt(10);
    this.securityPin = await bcrypt.hash(this.securityPin, salt);
});

userSchema.methods.comparePin = async function (candidatePin) {
    if (!this.securityPin) return false;
    return await bcrypt.compare(candidatePin, this.securityPin);
};

module.exports = mongoose.model('User', userSchema);