const mongoose = require('mongoose');

const settingsSchema = new mongoose.Schema({
    // ডেভেলপার রেজিস্ট্রেশন ফি
    developerRegistrationFree: { type: Boolean, default: true },
    developerRegistrationFee: { type: Number, default: 500 }, // BDT
    
    // পেমেন্ট গেটওয়ে (ভবিষ্যতের জন্য)
    paymentGateway: { type: String, enum: ['manual', 'sslcommerz', 'bkash'], default: 'manual' },
    paymentGatewayKeys: { type: Object, default: {} },
        // 🆕 ম্যানুয়াল পেমেন্ট নাম্বার (অ্যাডমিন সেটিংস থেকে)
    bkashNumber: { type: String, default: '' },
    nagadNumber: { type: String, default: '' },
    activePaymentMethod: { type: String, enum: ['bkash', 'nagad', 'both'], default: 'bkash' },
    
    // স্ক্যানার সেটিংস
    scannerEngine: { type: String, enum: ['virustotal', 'clamav', 'manual'], default: 'virustotal' },
    virusTotalApiKey: { type: String, default: '' },
    
    updatedAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Settings', settingsSchema);