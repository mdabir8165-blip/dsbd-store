const express = require('express');
const router = express.Router();
const Settings = require('../models/Settings');
const auth = require('../middleware/auth');

// পাবলিক সেটিংস
router.get('/public', async (req, res) => {
    try {
        let settings = await Settings.findOne();
        if (!settings) {
            settings = new Settings();
            await settings.save();
        }
        res.json({ 
            developerRegistrationFree: settings.developerRegistrationFree, 
            developerRegistrationFee: settings.developerRegistrationFee 
        });
    } catch (err) { res.status(500).json({ message: 'Failed' }); }
});

// অ্যাডমিন আপডেট
router.put('/admin/update', auth, async (req, res) => {
    try {
        if (req.user.role !== 'admin') return res.status(403).json({ message: 'Admin only' });
        
        const { 
            developerRegistrationFree, 
            developerRegistrationFee,
            paymentGateway,
            scannerEngine,
            virusTotalApiKey
        } = req.body;
        
        let settings = await Settings.findOne();
        if (!settings) settings = new Settings();
        
        if (developerRegistrationFree !== undefined) settings.developerRegistrationFree = developerRegistrationFree;
        if (developerRegistrationFee !== undefined) settings.developerRegistrationFee = developerRegistrationFee;
        if (paymentGateway) settings.paymentGateway = paymentGateway;
        if (scannerEngine) settings.scannerEngine = scannerEngine;
        if (virusTotalApiKey !== undefined) settings.virusTotalApiKey = virusTotalApiKey;
        
        settings.updatedAt = Date.now();
        await settings.save();
        res.json({ success: true, message: 'Settings updated', settings });
    } catch (err) { res.status(500).json({ message: 'Failed' }); }
});

module.exports = router;