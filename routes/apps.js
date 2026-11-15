const express = require('express');
const router = express.Router();
const multer = require('multer');
const crypto = require('crypto');
const path = require('path');
const fs = require('fs');
const App = require('../models/App');
const auth = require('../middleware/auth');
const { imageStorage } = require('../config/cloudinary');
const axios = require('axios');
const FormData = require('form-data'); 

const apkStorage = multer.memoryStorage();

async function uploadApkToGithub(fileBuffer, fileName) {
    const token = process.env.GITHUB_TOKEN;
    const repo = process.env.GITHUB_REPO;
    
    const releaseRes = await axios.post(`https://api.github.com/repos/${repo}/releases`, {
        tag_name: `v${Date.now()}`,
        name: 'App Release',
        body: 'Automated APK Upload',
        draft: false,
        prerelease: false
    }, {
        headers: { Authorization: `token ${token}` }
    });

    const uploadUrl = releaseRes.data.upload_url.split('{')[0];

    const form = new FormData();
    form.append('file', fileBuffer, { filename: fileName });

    const uploadRes = await axios.post(`${uploadUrl}?name=${fileName}`, form, {
        headers: {
            ...form.getHeaders(),
            Authorization: `token ${token}`
        }
    });

    return uploadRes.data.browser_download_url;
}

const customStorage = multer({
    storage: {
        _handleFile: function(req, file, cb) {
            if (file.fieldname === 'apk') {
                apkStorage._handleFile(req, file, cb);
            } else {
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

router.get('/', async (req, res) => {
    try {
        const apps = await App.find({ status: 'approved' }).sort({ createdAt: -1 });
        res.json({ apps });
    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
});

router.get('/developer/my-apps', auth, async (req, res) => {
    try {
        const apps = await App.find({ uploadedBy: req.user.id }).sort({ createdAt: -1 });
        res.json({ apps });
    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
});

router.get('/:id', async (req, res) => {
    try {
        const app = await App.findById(req.params.id);
        if (!app) return res.status(404).json({ message: 'App not found' });
        res.json({ app });
    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
});

router.post('/upload', auth, cpUploadReal, async (req, res) => {
    try {
        const { name, description, version, packageName, updateKey } = req.body;
        
        if (!req.files || !req.files['icon'] || !req.files['apk']) {
            return res.status(400).json({ message: 'Icon and APK are required' });
        }

        // 🆕 চেক করা হচ্ছে এটি নতুন অ্যাপ নাকি আপডেট
        const existingApp = await App.findOne({ packageName: packageName });

        if (existingApp) {
            // আপডেট হলে সিক্রেট কী মিলাতে হবে
            if (existingApp.updateSecretKey !== updateKey) {
                return res.status(403).json({ message: 'Invalid Update Secret Key!' });
            }
        }

        const iconUrl = req.files['icon'][0].path;
        const apkFile = req.files['apk'][0];
        const apkUrl = await uploadApkToGithub(apkFile.buffer, apkFile.originalname);
        const apkSize = apkFile.size;
        
        const screenshots = req.files['screenshots'] ? req.files['screenshots'].map(file => file.path) : [];
        const apkHash = crypto.createHash('sha256').update(apkFile.buffer).digest('hex'); 

        const status = req.user.role === 'admin' ? 'approved' : 'pending';
        const scanResult = req.user.role === 'admin' ? 'clean' : 'pending';

        // 🆕 নতুন অ্যাপ হলে সিক্রেট কী জেনারেট করো
        let secretKey = null;
        if (!existingApp) {
            secretKey = crypto.randomBytes(16).toString('hex');
        }

        const newApp = new App({
            name, description, version, packageName,
            size: apkSize,
            iconUrl, apkUrl, screenshots, apkHash,
            developerName: req.user.name || 'Unknown Developer',
            uploadedBy: req.user.id,
            status: status,
            scanResult: scanResult,
            scanMessage: status === 'approved' ? 'Scanned by DSBD Protect' : 'Waiting for scan',
            updateSecretKey: secretKey // 🆕 সিক্রেট কী সেভ
        });

        await newApp.save();
        
        // 🆕 রেসপন্সে সিক্রেট কী পাঠানো (শুধু প্রথমবার)
        res.status(201).json({ 
            message: 'App uploaded successfully', 
            app: newApp,
            secretKey: secretKey 
        });

    } catch (error) {
        console.error('Upload Error:', error);
        res.status(500).json({ message: 'Error uploading app', error: error.message });
    }
});

router.get('/admin/pending', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ message: 'Access denied' });
    try {
        const apps = await App.find({ status: 'pending' }).sort({ createdAt: -1 });
        res.json({ apps });
    } catch (error) { res.status(500).json({ message: 'Server error' }); }
});

router.put('/admin/approve/:id', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ message: 'Access denied' });
    try {
        const app = await App.findByIdAndUpdate(req.params.id, { status: 'approved' }, { new: true });
        res.json({ message: 'App approved', app });
    } catch (error) { res.status(500).json({ message: 'Server error' }); }
});

router.put('/admin/reject/:id', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ message: 'Access denied' });
    try {
        const app = await App.findByIdAndUpdate(req.params.id, { status: 'rejected' }, { new: true });
        res.json({ message: 'App rejected', app });
    } catch (error) { res.status(500).json({ message: 'Server error' }); }
});

router.get('/admin/verify', auth, (req, res) => {
    if (req.user.role === 'admin') {
        res.json({ success: true });
    } else {
        res.status(403).json({ success: false, message: 'Access denied' });
    }
});

router.delete('/admin/delete/:id', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ message: 'Access denied' });
    try {
        const app = await App.findByIdAndDelete(req.params.id);
        if (!app) return res.status(404).json({ message: 'App not found' });
        res.json({ success: true, message: 'App deleted successfully' });
    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
});

module.exports = router;