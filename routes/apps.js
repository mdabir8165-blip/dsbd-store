const express = require('express');
const router = express.Router();
const multer = require('multer');
const crypto = require('crypto');
const path = require('path');
const fs = require('fs');
const App = require('../models/App');
const auth = require('../middleware/auth');
const { imageStorage } = require('../config/cloudinary'); 

// APK ফাইল Render-এর ডিস্কে সেভ করার জন্য সেটআপ
const apkStorage = multer.diskStorage({
    destination: function (req, file, cb) {
        const dir = './uploads';
        if (!fs.existsSync(dir)) fs.mkdirSync(dir);
        cb(null, dir);
    },
    filename: function (req, file, cb) {
        cb(null, `${Date.now()}-${file.originalname.replace(/\s+/g, '_')}`);
    }
});

// আলাদা আলাদা স্টোরেজ ব্যবহার করে Multer কনফিগার
const upload = multer({ 
    storage: multer.diskStorage({}) // ডিফল্ট (পরের লাইনে ওভাররাইড হবে)
});

// ফাইল ফিল্ডের ওপর ভিত্তি করে স্টোরেজ ঠিক করা
const cpUpload = upload.fields([
    { name: 'icon', maxCount: 1 },
    { name: 'screenshots', maxCount: 5 },
    { name: 'apk', maxCount: 1 }
]);

// কাস্টম স্টোরেজ ইঞ্জিন (ছবি ক্লাউডে, APK ডিস্কে)
const customStorage = multer({
    storage: {
        _handleFile: function(req, file, cb) {
            if (file.fieldname === 'apk') {
                // APK হলে ডিস্কে সেভ করো
                apkStorage._handleFile(req, file, cb);
            } else {
                // ছবি হলে Cloudinary-তে পাঠাও
                imageStorage._handleFile(req, file, cb);
            }
        },
        _removeFile: function(req, file, cb) {
            if (file.fieldname === 'apk') {
                apkStorage._removeFile(req, file, cb);
            } else {
                imageStorage._removeFile(req, file, cb);
            }
        }
    }
});

const cpUploadReal = customStorage.fields([
    { name: 'icon', maxCount: 1 },
    { name: 'screenshots', maxCount: 5 },
    { name: 'apk', maxCount: 1 }
]);

// GET /api/apps
router.get('/', async (req, res) => {
    try {
        const apps = await App.find({ status: 'approved' }).sort({ createdAt: -1 });
        res.json({ apps });
    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
});

// GET /api/apps/developer/my-apps
router.get('/developer/my-apps', auth, async (req, res) => {
    try {
        const apps = await App.find({ uploadedBy: req.user.id }).sort({ createdAt: -1 });
        res.json({ apps });
    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
});

// GET /api/apps/:id
router.get('/:id', async (req, res) => {
    try {
        const app = await App.findById(req.params.id);
        if (!app) return res.status(404).json({ message: 'App not found' });
        res.json({ app });
    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
});

// POST /api/apps/upload
router.post('/upload', auth, cpUploadReal, async (req, res) => {
    try {
        const { name, description, version, packageName } = req.body;
        
        if (!req.files || !req.files['icon'] || !req.files['apk']) {
            return res.status(400).json({ message: 'Icon and APK are required' });
        }

        const iconUrl = req.files['icon'][0].path;
        // APK ফাইল Render-এর /uploads ফোল্ডারে সেভ হবে
        const apkUrl = `/uploads/${req.files['apk'][0].filename}`;
        
        const screenshots = req.files['screenshots'] ? req.files['screenshots'].map(file => file.path) : [];
        const apkHash = crypto.randomBytes(32).toString('hex'); 

        const status = req.user.role === 'admin' ? 'approved' : 'pending';
        const scanResult = req.user.role === 'admin' ? 'clean' : 'pending';

        const newApp = new App({
            name, description, version, packageName,
            iconUrl, apkUrl, screenshots,
            developerName: req.user.name || 'Unknown Developer',
            uploadedBy: req.user.id,
            status: status,
            scanResult: scanResult,
            scanMessage: status === 'approved' ? 'Manually approved by Admin' : 'Waiting for scan'
        });

        await newApp.save();
        res.status(201).json({ message: 'App uploaded successfully', app: newApp });

    } catch (error) {
        console.error('Upload Error:', error);
        res.status(500).json({ message: 'Error uploading app', error: error.message });
    }
});

// GET /api/apps/admin/pending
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