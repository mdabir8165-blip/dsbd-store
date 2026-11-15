const mongoose = require('mongoose');
const transactionSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    appId: { type: mongoose.Schema.Types.ObjectId, ref: 'App', required: true },
    amount: { type: Number, required: true },
    platformCommission: { type: Number, required: true }, // এডমিনের অংশ
    developerEarnings: { type: Number, required: true }, // ডেভেলপারের অংশ
    status: { type: String, enum: ['pending', 'completed', 'refunded'], default: 'pending' },
    paymentMethod: { type: String, required: true },
    transactionId: { type: String, required: true },
    createdAt: { type: Date, default: Date.now }
});
module.exports = mongoose.model('Transaction', transactionSchema);