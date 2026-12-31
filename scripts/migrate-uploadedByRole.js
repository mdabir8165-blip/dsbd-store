require('dotenv').config();
const mongoose = require('mongoose');
const App = require('../models/App');
const User = require('../models/User');

async function run() {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('Connected. Starting migration...');

    const apps = await App.find({ $or: [{ uploadedByRole: { $exists: false } }, { uploadedByRole: null }] });
    let updated = 0, skipped = 0;

    for (const app of apps) {
        if (!app.uploadedBy) {
            app.uploadedByRole = 'system';
            await app.save();
            updated++;
            continue;
        }
        const user = await User.findById(app.uploadedBy).select('role');
        if (!user) { skipped++; continue; } // প্রকৃত role যাচাই না করে assign নয়
        const role = ['admin', 'moderator', 'support'].includes(user.role) ? 'admin' : 'developer';
        app.uploadedByRole = role;
        await app.save();
        updated++;
    }
    console.log(`Migration done. Updated: ${updated}, Skipped (no uploader found): ${skipped}`);
    await mongoose.disconnect();
}

run().catch(err => { console.error(err); process.exit(1); });