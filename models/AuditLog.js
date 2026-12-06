const mongoose = require('mongoose');

const auditLogSchema = new mongoose.Schema({
    adminId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    adminName: { type: String, required: true },
    action: { type: String, required: true }, // যেমন: 'SUSPEND_USER', 'APPROVE_DEV'
    targetId: { type: String, default: null }, // যার ওপর অ্যাকশন নেওয়া হলো
    details: { type: String, default: '' }, // বিস্তারিত (কারণ বা মেসেজ)
    createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('AuditLog', auditLogSchema);