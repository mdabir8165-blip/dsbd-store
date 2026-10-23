const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const fs = require('fs');
require('dotenv').config();

const app = express();

// Uploads ফোল্ডার তৈরি
if (!fs.existsSync('./uploads')) fs.mkdirSync('./uploads');

// মিডলওয়্যার
app.use(cors());
app.use(express.json());
app.use('/uploads', express.static('uploads'));

// ডাটাবেস
const MONGO_URI = process.env.MONGO_URI;
mongoose.connect(MONGO_URI)
  .then(() => console.log('✅ MongoDB Connected'))
  .catch(err => console.log('❌ MongoDB Error:', err.message));

// রাউটস
app.get('/', (req, res) => res.json({ message: 'DSBD App Market API is running!' }));
app.use('/api/auth', require('./routes/auth'));
app.use('/api/apps', require('./routes/apps'));

// সার্ভার চালু
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`🚀 Server running on port ${PORT}`));