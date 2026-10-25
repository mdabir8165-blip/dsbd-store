const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const readline = require('readline');
require('dotenv').config();
const User = require('./models/User');

// টার্মিনালে টাইপ করার জন্য ইন্টারফেস তৈরি
const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});

// প্রশ্ন করার হেল্পার ফাংশন
function askQuestion(query) {
    return new Promise(resolve => rl.question(query, resolve));
}

// পাসওয়ার্ড টাইপ করার সময় সেটা যাতে স্ক্রিনে দেখা না যায় (গোপন রাখার জন্য)
function askHidden(query) {
    return new Promise(resolve => {
        const stdin = process.stdin;
        const stdout = process.stdout;
        
        stdout.write(query);
        stdin.resume();
        stdin.setRawMode(true);
        stdin.setEncoding('utf8');
        
        let password = '';
        
        const onData = (char) => {
            char = char.toString();
            if (char === '\n' || char === '\r' || char === '\u0004') {
                stdin.setRawMode(false);
                stdin.pause();
                stdin.removeListener('data', onData);
                stdout.write('\n');
                resolve(password);
            } else if (char === '\u0003') { // Ctrl+C
                process.exit();
            } else if (char === '\u007f') { // Backspace
                password = password.slice(0, -1);
            } else {
                password += char;
                // কোনো স্টার বা ডট দেখা যাবে না, একদম হাইডেন
            }
        };
        
        stdin.on('data', onData);
    });
}

async function main() {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        console.log('✅ DB Connected\n');

        // টার্মিনালে ইনপুট নেওয়া
        const name = await askQuestion('Enter Admin Name: ');
        const email = await askQuestion('Enter Admin Email: ');
        const password = await askHidden('Enter Admin Password (hidden): ');

        if (!name || !email || !password) {
            console.log('❌ All fields are required!');
            process.exit(1);
        }

        let existing = await User.findOne({ email });
        if (existing) {
            existing.role = 'admin';
            existing.password = password; // pre-save hook আবার হ্যাশ করবে
            await existing.save();
            console.log('\n✅ Existing user promoted to admin!');
        } else {
            const admin = new User({ name, email, password, role: 'admin' });
            await admin.save();
            console.log('\n✅ New admin created!');
        }

        console.log(`\n📧 Email: ${email}`);
        console.log(`🔑 Password: (hidden, you set it yourself)`);
        process.exit(0);
    } catch (err) {
        console.error('\n❌ Error:', err.message);
        process.exit(1);
    } finally {
        rl.close();
    }
}

main();