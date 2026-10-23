const mongoose = require('mongoose');

const appSchema = new mongoose.Schema({
    name: { type: String, required: true },
    description: { type: String, required: true },
    version: { type: String, default: '1.0.0' },
    size: { type: Number, default: 0 }, // বাইটে
    iconUrl: { type: String, default: '' },
    apkUrl: { type: String, default: '' },
    developerName: { type: String, default: 'Unknown' },
    rating: { type: Number, default: 0 },
    downloadsCount: { type: Number, default: 0 },
    createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('App', appSchema);