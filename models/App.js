const mongoose = require('mongoose');

const appSchema = new mongoose.Schema({
    name: { type: String, required: true },
    description: { type: String, required: true },
    version: { type: String, default: '1.0.0' },
    size: { type: Number, default: 0 },
    packageName: { type: String, default: '' },
    iconUrl: { type: String, default: '' },
    apkUrl: { type: String, required: true },
    apkHash: { type: String, default: '' }, // 👈 নতুন যোগ করা হলো
    updateSecretKey: { type: String, default: null }, // 🆕 আপডেটের জন্য সিক্রেট কী
    screenshots: [{ type: String }],
    developerName: { type: String, default: 'Unknown' },
    rating: { type: Number, default: 0 },
    downloadsCount: { type: Number, default: 0 },
        uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    uploadedByRole: { type: String, enum: ['admin', 'subadmin', 'developer', 'system'], default: 'system' }, // 🆕
status: { type: String, enum: ['pending', 'approved', 'rejected', 'hidden'], default: 'pending' },
       scanResult: { type: String, enum: ['clean', 'infected', 'manual_review', 'scanning'], default: 'scanning' },
    scanMessage: { type: String, default: '' },
    scannerName: { type: String, default: '' },       // 🆕
    scanDate: { type: Date, default: null },          // 🆕
    threatLevel: { type: String, enum: ['low', 'medium', 'high', 'critical', 'none'], default: 'none' },
        createdAt: { type: Date, default: Date.now },
    hideReason: { type: String, default: null } // 🆕 হাইড করার কারণ
});

module.exports = mongoose.model('App', appSchema);