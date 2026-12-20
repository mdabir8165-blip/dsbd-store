require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const path = require('path');
const adminRoutes = require('./routes/admin');

// ক্লাউডিনারি কনফিগ লোড করা (গুরুত্বপূর্ণ: অন্য রাউটের আগে হতে হবে)
require('./config/cloudinary');

// রাউটস ইমপোর্ট
const authRoutes = require('./routes/auth');
const appRoutes = require('./routes/apps');
const adRoutes = require('./routes/ads');
const settingRoutes = require('./routes/settings');
const userRoutes = require('./routes/users');
const reportRoutes = require('./routes/reports');

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// স্ট্যাটিক ফোল্ডার (যদিও এখন Cloudinary ব্যবহার করছি, তবে আগের ফাইলগুলোর জন্য)
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
app.use(express.static(path.join(__dirname, 'public')));

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/apps', appRoutes);
app.use('/api/ads', adRoutes);
app.use('/api/settings', settingRoutes);
app.use('/api/users', userRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/admin', adminRoutes);

// ডাটাবেস কানেকশন
mongoose.connect(process.env.MONGO_URI)
  .then(() => console.log('MongoDB Connected Successfully'))
  .catch((err) => console.log('MongoDB Connection Error:', err));

// সার্ভার স্টার্ট
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
});