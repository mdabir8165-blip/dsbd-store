const express = require('express');
const router = express.Router();
const Settings = require('../models/Settings');
const auth = require('../middleware/auth');

// 🆕 পাবলিক সেটিংস (সবাই দেখতে পারবে)
router.get('/public', async (req, res) => {
    try {
        let settings = await Settings.findOne();
        if (!settings) {
            settings = new Settings();
            await settings.save();
        }
        res.json({ 
            developerRegistrationFree: settings.developerRegistrationFree, 
            developerRegistrationFee: settings.developerRegistrationFee,
            maintenanceMode: settings.maintenanceMode || false // 🆕 মেইনটেন্যান্স মোড
        });
    } catch (err) { 
        console.error(err);
                res.json({ 
            developerRegistrationFree: settings.developerRegistrationFree, 
            developerRegistrationFee: settings.developerRegistrationFee,
            bkashNumber: settings.bkashNumber || '',
            nagadNumber: settings.nagadNumber || '',
            activePaymentMethod: settings.activePaymentMethod || 'bkash',
            maintenanceMode: settings.maintenanceMode || false
        }); 
    }
});

// 🆕 অ্যাডমিন আপডেট (শুধুমাত্র সুপার অ্যাডমিন পারবে)
router.put('/admin/update', auth, async (req, res) => {
    try {
        // 🆕 সিকিউরিটি চেক: মডারেটর বা সাপোর্ট এখানে ঢুকতে পারবে না
        if (req.user.role !== 'admin') {
            return res.status(403).json({ message: 'Access denied. Only Super Admin can change settings.' });
        }
        
           const { 
            developerRegistrationFree, 
            developerRegistrationFee,
            maintenanceMode,
            paymentGateway,
            scannerEngine,
            virusTotalApiKey,
            bkashNumber,        // 🆕
            nagadNumber,        // 🆕
            activePaymentMethod // 🆕
        } = req.body;
        
        let settings = await Settings.findOne();
        if (!settings) settings = new Settings();
        
        if (developerRegistrationFree !== undefined) settings.developerRegistrationFree = developerRegistrationFree;
        if (developerRegistrationFee !== undefined) settings.developerRegistrationFee = developerRegistrationFee;
        if (maintenanceMode !== undefined) settings.maintenanceMode = maintenanceMode; // 🆕 মেইনটেন্যান্স মোড
        if (paymentGateway) settings.paymentGateway = paymentGateway;
        if (scannerEngine) settings.scannerEngine = scannerEngine;
        if (virusTotalApiKey !== undefined) settings.virusTotalApiKey = virusTotalApiKey;

                if (bkashNumber !== undefined) settings.bkashNumber = bkashNumber;
        if (nagadNumber !== undefined) settings.nagadNumber = nagadNumber;
        if (activePaymentMethod) settings.activePaymentMethod = activePaymentMethod;
        
        settings.updatedAt = Date.now();
        await settings.save();
        
        res.json({ success: true, message: 'Settings updated successfully', settings });
    } catch (err) { 
        console.error(err);
        res.status(500).json({ message: 'Failed to update settings' }); 
    }
});

module.exports = router;