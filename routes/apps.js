const express = require('express');
const router = express.Router();
const multer = require('multer');
const crypto = require('crypto');
const path = require('path');
const fs = require('fs');
const App = require('../models/App');
const { scanApk } = require('../utils/scanner');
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

router.get('/by-package/:packageName', async (req, res) => {
    try {
        const app = await App.findOne({ packageName: req.params.packageName }).select('packageName status');
        res.json({ exists: !!app });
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

        // 🆕 নতুন নাকি আপডেট
        const existingApp = await App.findOne({ packageName: packageName });

        if (existingApp) {
            // 🆕 আপডেট: শুধু অ্যাপের মালিক (ডেভেলপার) বা অ্যাডমিন পারবে, আর সিক্রেট কী মিলতে হবে
            const isOwner = existingApp.uploadedBy && existingApp.uploadedBy.toString() === req.user.id;
            if (req.user.role !== 'admin' && !isOwner) {
                return res.status(403).json({ message: 'You do not own this app.' });
            }
            if (existingApp.updateSecretKey && existingApp.updateSecretKey !== updateKey) {
                return res.status(403).json({ message: 'Invalid Update Secret Key!' });
            }
        }

        const iconUrl = req.files['icon'][0].path;
        const apkFile = req.files['apk'][0];
        const apkSize = apkFile.size;
        const screenshots = req.files['screenshots'] ? req.files['screenshots'].map(file => file.path) : [];
        const apkHash = crypto.createHash('sha256').update(apkFile.buffer).digest('hex');

        // 🆕 APK GitHub Release-এ আপলোড
        const apkUrl = await uploadApkToGithub(apkFile.buffer, apkFile.originalname);

        // 🆕 DSBD Protect স্ক্যান (আসল)
        const scan = await scanApk(apkHash);
        
                // 🆕 ব্যাকগ্রাউন্ডে স্ক্যান — আপলোড রেসপন্স আটকাবে না
        const status = req.user.role === 'admin' ? 'approved' : 'pending';

        // প্রাথমিক সেভ (scanResult: scanning)
        const secretKey = existingApp ? existingApp.updateSecretKey : crypto.randomBytes(16).toString('hex');

        let savedApp;
        if (existingApp) {
            existingApp.name = name || existingApp.name;
            existingApp.description = description || existingApp.description;
            existingApp.version = version || existingApp.version;
            existingApp.iconUrl = iconUrl;
            existingApp.apkUrl = apkUrl;
            existingApp.size = apkSize;
            existingApp.apkHash = apkHash;
            existingApp.screenshots = screenshots.length ? screenshots : existingApp.screenshots;
            existingApp.scanResult = 'scanning';
            existingApp.scanMessage = 'Scanning in progress...';
            existingApp.status = status;
            existingApp.developerName = req.user.name || existingApp.developerName;
            savedApp = await existingApp.save();
        } else {
            savedApp = new App({
                name, description, version, packageName,
                size: apkSize,
                iconUrl, apkUrl, screenshots, apkHash,
                developerName: req.user.name || 'Unknown Developer',
                uploadedBy: req.user.id,
                status: status,
                scanResult: 'scanning',
                scanMessage: 'Scanning in progress...',
                updateSecretKey: secretKey
            });
            await savedApp.save();
        }

        // 🆕 ব্যাকগ্রাউন্ডে স্ক্যান চালাও (response আটকাবে না)
        (async () => {
            try {
                const scan = await scanApk(apkHash, apkFile.buffer, apkFile.originalname);
                await App.findByIdAndUpdate(savedApp._id, {
                    scanResult: scan.status,
                    scanMessage: scan.message
                });
                console.log(`[BG SCAN] App ${savedApp._id} → ${scan.status}: ${scan.message}`);
            } catch (e) {
                console.error('[BG SCAN] Error:', e.message);
                await App.findByIdAndUpdate(savedApp._id, {
                    scanResult: 'failed',
                    scanMessage: 'Background scan failed. Manual review required.'
                });
            }
        })();

        res.status(201).json({
            message: existingApp ? 'App updated successfully. Scan running in background.' : 'App uploaded successfully. Scan running in background.',
            app: savedApp,
            secretKey: existingApp ? undefined : secretKey
        });
    } catch (error) {
        console.error('Upload Error:', error);
        res.status(500).json({ message: 'Error uploading app', error: error.message });
    }
});


router.put('/admin/approve/:id', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ message: 'Access denied' });
    try {
        const app = await App.findById(req.params.id);
        if (!app) return res.status(404).json({ message: 'App not found' });

        if (app.scanResult === 'threat') {
            return res.status(400).json({ message: 'Cannot approve: VirusTotal flagged this APK as threat.' });
        }

        app.status = 'approved';
        await app.save();
        res.json({ message: 'App approved', app });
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