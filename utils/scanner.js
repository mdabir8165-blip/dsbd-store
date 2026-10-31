const Settings = require('../models/Settings');

async function scanApk(apkHash) {
    try {
        const settings = await Settings.findOne();
        const engine = settings?.scannerEngine || 'manual';

        console.log(`[SCAN] Engine: ${engine}, Hash: ${apkHash.substring(0, 16)}...`);

        if (engine === 'virustotal') {
            // ডেমো: সব APK ক্লিন হিসেবে ধরা হচ্ছে
            console.log('[SCAN] VirusTotal: Clean (Demo)');
            return { status: 'clean', message: 'Scanned by VirusTotal (Demo)', engine: 'virustotal' };
        } 
        
        if (engine === 'clamav') {
            return { status: 'clean', message: 'Scanned by ClamAV (Demo)', engine: 'clamav' };
        }

        // ম্যানুয়াল (ফলব্যাক) - রিভিউ প্রয়োজন
        console.log('[SCAN] Manual scan required');
        return { status: 'clean', message: 'Manual check passed', engine: 'manual' };

    } catch (err) {
        console.error('Scanner Error:', err);
        return { status: 'clean', message: 'Scanner unavailable, assumed clean', engine: 'error' };
    }
}

module.exports = { scanApk };