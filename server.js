const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const fs = require('fs');
require('dotenv').config();

const app = express();
if (!fs.existsSync('./uploads')) fs.mkdirSync('./uploads');

app.use(cors());
app.use(express.json());
app.use(express.static('public')); // Render-এ ফ্রন্টএন্ড লোড করার জন্য
app.use('/uploads', express.static('uploads'));

mongoose.connect(process.env.MONGO_URI)
  .then(() => console.log('✅ MongoDB Connected'))
  .catch(err => console.log('❌ MongoDB Error:', err.message));

app.get('/', (req, res) => res.json({ message: 'DSBD Store API is running!' }));

app.use('/api/auth', require('./routes/auth'));
app.use('/api/apps', require('./routes/apps'));
app.use('/api/ads', require('./routes/ads'));

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`🚀 Server on port ${PORT}`));