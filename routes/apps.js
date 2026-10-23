const express = require('express');
const multer = require('multer');
const path = require('path');
const App = require('../models/App');
const router = express.Router();

// ফাইল আপলোডের সেটিং
const storage = multer.diskStorage({
    destination: './uploads/',
    filename: (req, file, cb) => {
        cb(null, Date.now() + path.extname(file.originalname));
    }
});
const upload = multer({ storage });

// ============= App List =============
router.get('/', async (req, res) => {
    try {
        const apps = await App.find().sort({ createdAt: -1 });
        res.json({ apps });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// ============= App Details =============
router.get('/:id', async (req, res) => {
    try {
        const app = await App.findById(req.params.id);
        if (!app) return res.status(404).json({ message: 'App not found' });
        res.json(app);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// ============= Upload App =============
router.post('/upload', upload.single('apk'), async (req, res) => {
    try {
        const { name, description, version, size, iconUrl, developerName } = req.body;
        const app = new App({
            name, description, version, size,
            iconUrl, developerName,
            apkUrl: req.file ? `/uploads/${req.file.filename}` : ''
        });
        await app.save();
        res.json({ message: 'App uploaded', app });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

module.exports = router;