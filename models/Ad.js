const mongoose = require('mongoose');
const adSchema = new mongoose.Schema({
    title: { type: String, required: true },
    description: { type: String, required: true },
    imageUrl: { type: String, required: true },
    targetUrl: { type: String, required: true },
    developerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, // কোন ডেভেলপার রিকোয়েস্ট করেছে
    status: { type: String, enum: ['pending', 'approved', 'rejected', 'active'], default: 'pending' },
    views: { type: Number, default: 0 },
    clicks: { type: Number, default: 0 },
    budget: { type: Number, required: true },
    createdAt: { type: Date, default: Date.now }
});
module.exports = mongoose.model('Ad', adSchema);