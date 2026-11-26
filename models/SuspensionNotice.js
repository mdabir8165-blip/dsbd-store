const mongoose = require('mongoose');

const suspensionNoticeSchema = new mongoose.Schema({
    ticketHash: { type: String, required: true, unique: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    status: { type: String, default: 'suspended' },
    message: { type: String },
    suspensionEnd: { type: Date },
    suspensionReference: { type: String },
    expiresAt: { type: Date, required: true }
});

// TTL Index (২ মিনিট পর ডাটা অটো ডিলিট হয়ে যাবে)
suspensionNoticeSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model('SuspensionNotice', suspensionNoticeSchema);