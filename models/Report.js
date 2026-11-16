const mongoose = require('mongoose');
const reportSchema = new mongoose.Schema({
    reportedUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    reportedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    reason: { type: String, required: true },
    appId: { type: mongoose.Schema.Types.ObjectId, ref: 'App' }, // যদি অ্যাপের বিরুদ্ধে রিপোর্ট হয়
    status: { type: String, enum: ['pending', 'resolved', 'dismissed'], default: 'pending' },
    createdAt: { type: Date, default: Date.now }
});
module.exports = mongoose.model('Report', reportSchema);