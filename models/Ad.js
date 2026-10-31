const mongoose = require('mongoose');

const adSchema = new mongoose.Schema({
    appId: { type: mongoose.Schema.Types.ObjectId, ref: 'App', required: true },
    developerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true },
    imageUrl: { type: String, required: true },
    targetUrl: { type: String, required: true },
    
    // রেভিনিউ ও পারফরম্যান্স ট্র্যাকিং
    clicks: { type: Number, default: 0 },
    views: { type: Number, default: 0 },
    budget: { type: Number, default: 0 }, // ডেভেলপারের মোট বাজেট
    costPerClick: { type: Number, default: 0.5 }, // প্রতি ক্লিকে খরচ (ডলার)
    totalSpent: { type: Number, default: 0 }, // এখন পর্যন্ত খরচ
    
    // স্টেটাস
    status: { type: String, enum: ['pending', 'approved', 'rejected', 'paused'], default: 'pending' },
    isActive: { type: Boolean, default: false },
    adminNote: { type: String, default: '' },
    
    createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Ad', adSchema);