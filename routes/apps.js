const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const App = require('../models/App');
const auth = require('../middleware/auth');
const router = express.Router();

const uploadDir = './uploads';
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir);

const storage = multer.diskStorage({
    destination: uploadDir,
    filename: (req, file, cb) => {
        cb(null, Date.now() + path.extname(file.originalname));
    }
});
const upload = multer({ storage });

// ১. পাবলিক অ্যাপ লিস্ট (approved only)
router.get('/', async (req, res) => {
    try {
        const apps = await App.find({ status: 'approved' }).sort({ createdAt: -1 });
        res.json({ apps });
    } catch (err) {
        res.status(500).json({ message: 'Failed' });
    }
});

// ২. ডেভেলপারের নিজের অ্যাপ
router.get('/developer/my-apps', auth, async (req, res) => {
    try {
        const apps = await App.find({ uploadedBy: req.user._id }).sort({ createdAt: -1 });
        res.json({ apps });
    } catch (err) {
        res.status(500).json({ message: 'Failed' });
    }
});

// ৩. সিঙ্গেল অ্যাপ
router.get('/:id', async (req, res) => {
    try {
        const app = await App.findById(req.params.id);
        if (!app) return res.status(404).json({ message: 'Not found' });
        res.json(app);
    } catch (err) {
        res.status(500).json({ message: 'Failed' });
    }
});

// ৪. অ্যাপ আপলোড (APK + DSBD Protect Scan)
router.post('/upload', auth, upload.single('apk'), async (req, res) => {
    try {
        const { name, description, version, size, iconUrl, developerName, packageName } = req.body;
        
        let scanResult = 'clean';
        let scanMessage = 'Scanned by DSBD Protect';
        let threatLevel = 'none';

        if (packageName) {
            try {
                const scanRes = await fetch('https://dsbd-server.onrender.com/api/protect/scan', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ packageName })
                });
                const scanData = await scanRes.json();
                if (scanData.success) {
                    if (scanData.isMalware) {
                        scanResult = 'threat';
                        threatLevel = scanData.threatLevel || 'high';
                        scanMessage = scanData.message || 'Malware detected';
                    } else {
                        scanResult = 'clean';
                        scanMessage = 'No threats found';
                    }
                }
            } catch (e) {
                scanResult = 'scanning';
                scanMessage = 'Scan server unreachable';
            }
        }

        const isAdmin = req.user.role === 'admin';
        const app = new App({
            name, description, version, size: size || 0, packageName,
            iconUrl, developerName: developerName || req.user.name,
            apkUrl: req.file ? `/uploads/${req.file.filename}` : '',
            uploadedBy: req.user._id,
            status: isAdmin ? 'approved' : 'pending',
            scanResult, scanMessage, threatLevel
        });
        await app.save();
        
        res.json({ message: isAdmin ? 'App uploaded & approved!' : 'Submitted for approval', app });
    } catch (err) {
        res.status(500).json({ message: 'Upload failed' });
    }
});

// ৫. অ্যাডমিন পেন্ডিং লিস্ট
router.get('/admin/pending', auth, async (req, res) => {
    try {
        if (req.user.role !== 'admin') return res.status(403).json({ message: 'Admin only' });
        const apps = await App.find({ status: 'pending' }).populate('uploadedBy', 'name email');
        res.json({ apps });
    } catch (err) {
        res.status(500).json({ message: 'Failed' });
    }
});

// ৬. অ্যাডমিন অ্যাপ্রুভ
router.put('/admin/approve/:id', auth, async (req, res) => {
    try {
        if (req.user.role !== 'admin') return res.status(403).json({ message: 'Admin only' });
        const app = await App.findByIdAndUpdate(req.params.id, { status: 'approved' }, { new: true });
        res.json({ message: 'Approved', app });
    } catch (err) {
        res.status(500).json({ message: 'Failed' });
    }
});

// ৭. অ্যাডমিন রিজেক্ট
router.put('/admin/reject/:id', auth, async (req, res) => {
    try {
        if (req.user.role !== 'admin') return res.status(403).json({ message: 'Admin only' });
        const app = await App.findByIdAndUpdate(req.params.id, { status: 'rejected' }, { new: true });
        res.json({ message: 'Rejected', app });
    } catch (err) {
        res.status(500).json({ message: 'Failed' });
    }
});

module.exports = router;