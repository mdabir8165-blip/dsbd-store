const express = require('express');
const router = express.Router();
const Ad = require('../models/Ad');
const auth = require('../middleware/auth');

// ১. হোম পেজের জন্য র‍্যান্ডম অ্যাড
router.get('/random', async (req, res) => {
    try {
        const ads = await Ad.aggregate([
            { $match: { isActive: true } },
            { $sample: { size: 1 } }
        ]);
        res.json({ ad: ads.length > 0 ? ads[0] : null });
    } catch (err) {
        res.status(500).json({ message: 'Failed to fetch ad' });
    }
});

// ২. ভিউ ট্র্যাক
router.post('/:id/view', async (req, res) => {
    try {
        await Ad.findByIdAndUpdate(req.params.id, { $inc: { views: 1 } });
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ message: 'Failed' });
    }
});

// ৩. ক্লিক ট্র্যাক
router.post('/:id/click', async (req, res) => {
    try {
        await Ad.findByIdAndUpdate(req.params.id, { $inc: { clicks: 1 } });
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ message: 'Failed' });
    }
});

// ৪. অ্যাড তৈরি (লগইন লাগবে)
router.post('/create', auth, async (req, res) => {
    try {
        const { appId, title, imageUrl, targetUrl } = req.body;
        if (!appId || !title || !imageUrl || !targetUrl) {
            return res.status(400).json({ message: 'All fields required' });
        }
        const ad = new Ad({ appId, title, imageUrl, targetUrl });
        await ad.save();
        res.json({ success: true, ad });
    } catch (err) {
        res.status(500).json({ message: 'Failed' });
    }
});

module.exports = router;