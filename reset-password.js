// reset-password.js
require('dotenv').config();
const mongoose = require('mongoose');
const readline = require('readline');
const User = require('./models/User'); // তোমার User মডেলের সঠিক পাথ দিও

const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});

console.log("=== DSBD Admin Password Reset Tool ===");

rl.question("Enter Admin Email: ", (email) => {
    rl.question("Enter New Password: ", async (newPassword) => {
        
        try {
            await mongoose.connect(process.env.MONGO_URI);
            console.log("Database connected...");

            const user = await User.findOne({ email: email.trim() });
            
            if (!user) {
                console.log("❌ User not found with this email!");
                process.exit(0);
            }

            // পাসওয়ার্ড সেট করা (তোমার User মডেলে pre-save hook থাকলে অটো হ্যাশ হবে)
            user.password = newPassword.trim();
            await user.save();

            console.log("✅ Password successfully updated for:", email);
            
        } catch (error) {
            console.log("❌ Error:", error.message);
        } finally {
            mongoose.disconnect();
            rl.close();
        }
    });
});