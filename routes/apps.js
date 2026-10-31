const express = require('express');
const router = express.Router();
const multer = require('multer');
const crypto = require('crypto');
const App = require('../models/App');
const auth = require('../middleware/auth');
const { storage } = require('../config/cloudinary'); // নতুন Cloudinary স্টোরেজ
const scanner = require('../utils/scanner'); // তোমার স্ক্যানার ফাংশন

// Multer Setup (Cloudinary Storage ব্যবহার করে)
const upload = multer({ 
    storage: storage,
    limits: { fileSize: 100 * 1024 * 1024 } // সর্বোচ্চ ১০০MB (APK এর জন্য)
});

// অ্যাপ আপলোডের জন্য একাধিক ফিল্ড হ্যান্ডেল করা
const cpUpload = upload.fields([
    { name: 'icon', maxCount: 1 },
    { name: 'apk', maxCount: 1 },
    { name: 'screenshots', maxCount: 5 }
]);

// GET /api/apps (শুধুমাত্র approved অ্যাপগুলো দেখাবে)
router.get('/', async (req, res) => {
    try {
        const apps = await App.find({ status: 'approved' }).sort({ createdAt: -1 });
        res.json({ apps });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Server error while fetching apps' });
    }
});

// GET /api/apps/developer/my-apps (ডেভেলপারের নিজের অ্যাপ)
router.get('/developer/my-apps', auth, async (req, res) => {
    try {
        const apps = await App.find({ uploadedBy: req.user.id }).sort({ createdAt: -1 });
        res.json({ apps });
    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
});

// GET /api/apps/:id (একটি নির্দিষ্ট অ্যাপের ডিটেইলস)
router.get('/:id', async (req, res) => {
    try {
        const app = await App.findById(req.params.id);
        if (!app) return res.status(404).json({ message: 'App not found' });
        res.json({ app });
    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
});

// POST /api/apps/upload (নতুন অ্যাপ আপলোড)
router.post('/upload', auth, cpUpload, async (req, res) => {
    try {
        const { name, description, version, packageName } = req.body;
        
        if (!req.files || !req.files['apk'] || !req.files['icon']) {
            return res.status(400).json({ message: 'APK and Icon are required' });
        }

        // Cloudinary থেকে লিংকগুলো নেওয়া হচ্ছে
        const iconUrl = req.files['icon'][0].path;
        const apkUrl = req.files['apk'][0].path;
        
        const screenshots = req.files['screenshots'] ? req.files['screenshots'].map(file => file.path) : [];

        // APK এর হ্যাশ তৈরি (তোমার লজিক অনুযায়ী)
        // নোট: এখানে সরাসরি হ্যাশ বের করা কঠিন কারণ ফাইলটা Cloudinary-তে গেছে। 
        // আমরা আপাতত ফাইলের সাইজ বা ডামি হ্যাশ দিতে পারি, অথবা future-এ এটা ঠিক করব।
        const apkHash = crypto.randomBytes(32).toString('hex'); // সাময়িক হ্যাশ

        // Admin হলে সরাসরি Approved, নাহলে Pending
        const status = req.user.role === 'admin' ? 'approved' : 'pending';
        const scanResult = req.user.role === 'admin' ? 'clean' : 'pending';

        // নতুন অ্যাপ তৈরি
        const newApp = new App({
            name,
            description,
            version,
            packageName,
            iconUrl,
            apkUrl,
            screenshots,
            developerName: req.user.name || 'Unknown Developer',
            uploadedBy: req.user.id,
            status: status,
            scanResult: scanResult,
            scanMessage: status === 'approved' ? 'Manually approved by Admin' : 'Waiting for scan'
        });

        await newApp.save();

        // যদি Admin না হয়, তবে স্ক্যানার চালানোর চেষ্টা করবে (ভবিষ্যতের জন্য)
        if (req.user.role !== 'admin') {
            // scanner.scanApp(newApp._id); // তোমার ফাংশন
        }

        res.status(201).json({ message: 'App uploaded successfully', app: newApp });

    } catch (error) {
        console.error('Upload Error:', error);
        res.status(500).json({ message: 'Error uploading app', error: error.message });
    }
});

// GET /api/apps/admin/pending (অ্যাডমিন প্যানেলের জন্য)
router.get('/admin/pending', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ message: 'Access denied' });
    try {
        const apps = await App.find({ status: 'pending' }).sort({ createdAt: -1 });
        res.json({ apps });
    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
});

// PUT /api/apps/admin/approve/:id
router.put('/admin/approve/:id', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ message: 'Access denied' });
    try {
        const app = await App.findByIdAndUpdate(req.params.id, { status: 'approved' }, { new: true });
        res.json({ message: 'App approved', app });
    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
});

// PUT /api/apps/admin/reject/:id
router.put('/admin/reject/:id', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ message: 'Access denied' });
    try {
        const app = await App.findByIdAndUpdate(req.params.id, { status: 'rejected' }, { new: true });
        res.json({ message: 'App rejected', app });
    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
});

module.exports = router;