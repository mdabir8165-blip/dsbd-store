const express = require('express');
const router = express.Router();
const Ad = require('../models/Ad');
const auth = require('../middleware/auth');

// ==========================================
// ১. পাবলিক - হোম পেজের জন্য র‍্যান্ডম অ্যাড
// ==========================================
router.get('/random', async (req, res) => {
    try {
        const ads = await Ad.aggregate([
            { $match: { isActive: true, status: 'approved' } },
            { $sample: { size: 1 } }
        ]);
        res.json({ ad: ads.length > 0 ? ads[0] : null });
    } catch (err) {
        res.status(500).json({ message: 'Failed to fetch ad' });
    }
});

// ==========================================
// ২. পাবলিক - ভিউ ট্র্যাক
// ==========================================
router.post('/:id/view', async (req, res) => {
    try {
        await Ad.findByIdAndUpdate(req.params.id, { $inc: { views: 1 } });
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ message: 'Failed' });
    }
});

// ==========================================
// ৩. পাবলিক - ক্লিক ট্র্যাক (রেভিনিউ হিসাব)
// ==========================================
router.post('/:id/click', async (req, res) => {
    try {
        const ad = await Ad.findById(req.params.id);
        if (!ad) return res.status(404).json({ message: 'Ad not found' });
        
        // ক্লিক বাড়ানো এবং টোটাল স্পেন্ট হিসাব
        ad.clicks += 1;
        ad.totalSpent += ad.costPerClick;
        
        // বাজেট শেষ হলে অ্যাড পজ
        if (ad.totalSpent >= ad.budget && ad.budget > 0) {
            ad.isActive = false;
            ad.status = 'paused';
        }
        
        await ad.save();
        res.json({ success: true, redirectUrl: ad.targetUrl });
    } catch (err) {
        res.status(500).json({ message: 'Failed' });
    }
});

// ==========================================
// ৪. ডেভেলপার - অ্যাড রিকোয়েস্ট পাঠানো
// ==========================================
router.post('/request', auth, async (req, res) => {
    try {
        const { appId, title, imageUrl, targetUrl, budget, costPerClick } = req.body;
        
        if (!appId || !title || !imageUrl || !targetUrl || !budget) {
            return res.status(400).json({ message: 'All fields are required' });
        }

        const ad = new Ad({
            appId, 
            developerId: req.user._id,
            title, imageUrl, targetUrl,
            budget: Number(budget),
            costPerClick: Number(costPerClick) || 0.5,
            status: 'pending',
            isActive: false
        });
        
        await ad.save();
        res.json({ success: true, message: 'Ad request submitted for admin approval', ad });
    } catch (err) {
        res.status(500).json({ message: 'Failed to request ad' });
    }
});

// ==========================================
// ৫. ডেভেলপার - নিজের অ্যাডের হিসাব
// ==========================================
router.get('/my-ads', auth, async (req, res) => {
    try {
        const ads = await Ad.find({ developerId: req.user._id }).populate('appId', 'name');
        res.json({ ads });
    } catch (err) {
        res.status(500).json({ message: 'Failed to load my ads' });
    }
});

// ==========================================
// ৬. অ্যাডমিন - সব পেন্ডিং অ্যাড দেখুন
// ==========================================
router.get('/admin/pending', auth, async (req, res) => {
    try {
        if (req.user.role !== 'admin') return res.status(403).json({ message: 'Admin only' });
        const ads = await Ad.find({ status: 'pending' })
            .populate('appId', 'name')
            .populate('developerId', 'name email');
        res.json({ ads });
    } catch (err) {
        res.status(500).json({ message: 'Failed' });
    }
});

// ==========================================
// ৭. অ্যাডমিন - অ্যাড অ্যাপ্রুভ/রিজেক্ট
// ==========================================
router.put('/admin/review/:id', auth, async (req, res) => {
    try {
        if (req.user.role !== 'admin') return res.status(403).json({ message: 'Admin only' });
        const { status, adminNote } = req.body;
        
        const ad = await Ad.findByIdAndUpdate(req.params.id, {
            status: status, // 'approved' | 'rejected'
            isActive: status === 'approved',
            adminNote: adminNote || ''
        }, { new: true });
        
        res.json({ success: true, message: `Ad ${status}`, ad });
    } catch (err) {
        res.status(500).json({ message: 'Failed' });
    }
});

// ==========================================
// ৮. অ্যাডমিন - সরাসরি নিজের অ্যাড তৈরি
// ==========================================
router.post('/admin/create', auth, async (req, res) => {
    try {
        if (req.user.role !== 'admin') return res.status(403).json({ message: 'Admin only' });
        const { appId, title, imageUrl, targetUrl, budget } = req.body;
        
        const ad = new Ad({
            appId, 
            developerId: req.user._id,
            title, imageUrl, targetUrl,
            budget: Number(budget) || 0,
            status: 'approved',
            isActive: true
        });
        
        await ad.save();
        res.json({ success: true, message: 'Admin ad created & activated', ad });
    } catch (err) {
        res.status(500).json({ message: 'Failed to create ad' });
    }
});

// ==========================================
// ৯. অ্যাডমিন - সব অ্যাডের রিপোর্ট
// ==========================================
router.get('/admin/report', auth, async (req, res) => {
    try {
        if (req.user.role !== 'admin') return res.status(403).json({ message: 'Admin only' });
        const ads = await Ad.find()
            .populate('appId', 'name')
            .populate('developerId', 'name email')
            .sort({ createdAt: -1 });
        
        // মোট রেভিনিউ (সব অ্যাডের totalSpent যোগ)
        const totalRevenue = ads.reduce((sum, ad) => sum + (ad.totalSpent || 0), 0);
        
        res.json({ ads, totalRevenue });
    } catch (err) {
        res.status(500).json({ message: 'Failed' });
    }
});

module.exports = router;