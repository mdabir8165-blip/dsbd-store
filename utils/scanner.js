const Settings = require('../models/Settings');
const axios = require('axios');
const App = require('../models/App');

const VT_BASE = 'https://www.virustotal.com/api/v3';
const MB_BASE = 'https://mb-api.abuse.ch/api/v1/';
const VT_MAX_UPLOAD = 32 * 1024 * 1024; // 32MB ফ্রি API সীমা

// 🆕 concurrent scan ব্লক
const inProgress = new Set();

function normalizeResult(vtStatus, vtMessage, vtTotal = 0) {
    return { scanResult: vtStatus, scanMessage: vtMessage, scannerName: 'VirusTotal', scanDate: new Date(), totalEngines: vtTotal };
}

// 🆕 MalwareBazaar hash lookup (ফ্রি, key ছাড়া)
async function checkMalwareBazaar(apkHash) {
    try {
        const res = await axios.post(MB_BASE, new URLSearchParams({ query: 'get_info', hash: apkHash }), {
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            timeout: 15000
        });
        const q = res.data?.query_status;
        if (q === 'ok' && res.data.data?.length > 0) {
            return { infected: true, message: 'Hash found in MalwareBazaar malware database.' };
        }
        return { infected: false };
    } catch (e) {
        console.error('[SCAN] MalwareBazaar error:', e.message);
        return { infected: false, error: true };
    }
}

// 🆕 VirusTotal hash lookup
async function checkVirusTotalHash(apkHash, apiKey) {
    try {
        const res = await axios.get(`${VT_BASE}/files/${apkHash}`, {
            headers: { 'x-apikey': apiKey }, timeout: 20000
        });
        const stats = res.data?.data?.attributes?.last_analysis_stats || {};
        const malicious = (stats.malicious || 0) + (stats.suspicious || 0);
        const total = Object.values(stats).reduce((a, b) => a + b, 0) || 0;
        if (malicious > 0) {
            return { found: true, infected: true, message: `Threat detected: ${malicious}/${total} engines flagged this APK.`, total };
        }
        return { found: true, infected: false, message: `Scanned by VirusTotal: 0/${total} engines flagged.`, total };
    } catch (err) {
        if (err.response && err.response.status === 404) return { found: false };
        throw err;
    }
}

// 🆕 মূল স্ক্যান ফাংশন
async function scanApk(apkHash, apkBuffer, fileName) {
    // 1. একই hash আগে স্ক্যান হয়েছে কি না (cache)
    const cached = await App.findOne({ apkHash: apkHash, scanResult: { $in: ['clean', 'infected'] } }).select('scanResult scanMessage scannerName scanDate');
    if (cached) {
        console.log('[SCAN] Cache hit:', cached.scanResult);
        return { scanResult: cached.scanResult, scanMessage: cached.scanMessage, scannerName: cached.scannerName, scanDate: cached.scanDate };
    }

    // 2. concurrent scan ব্লক
    if (inProgress.has(apkHash)) {
        return { scanResult: 'manual_review', scanMessage: 'Scan already in progress for this APK. Manual review required.', scannerName: 'System', scanDate: new Date() };
    }
    inProgress.add(apkHash);

    try {
        // 3. MalwareBazaar চেক
        const mb = await checkMalwareBazaar(apkHash);
        if (mb.infected) {
            return { scanResult: 'infected', scanMessage: mb.message, scannerName: 'MalwareBazaar', scanDate: new Date() };
        }

        // 4. VirusTotal hash lookup
        const settings = await Settings.findOne();
        const apiKey = process.env.VIRUSTOTAL_API_KEY || settings?.virusTotalApiKey || '';
        if (apiKey) {
            try {
                const vt = await checkVirusTotalHash(apkHash, apiKey);
                if (vt.found) {
                    return { scanResult: vt.infected ? 'infected' : 'clean', scanMessage: vt.message, scannerName: 'VirusTotal', scanDate: new Date() };
                }
            } catch (e) {
                console.error('[SCAN] VT lookup error:', e.message);
                // নেটওয়ার্ক সমস্যা → manual_review
                if (!e.response) {
                    return { scanResult: 'manual_review', scanMessage: 'VirusTotal unreachable. Manual review required.', scannerName: 'VirusTotal', scanDate: new Date() };
                }
            }
        }

        // 5. hash পাওয়া যায়নি — ছোট APK হলে আপলোড (ভবিষ্যতে), বড় হলে manual_review
        if (apkBuffer && apkBuffer.length > VT_MAX_UPLOAD) {
            return { scanResult: 'manual_review', scanMessage: 'APK too large for VirusTotal free API. Manual review required.', scannerName: 'VirusTotal', scanDate: new Date() };
        }

        // 6. নতুন/ইউনিক APK — ফ্রি API-তে আপলোড.poll নেই (413 এড়াতে), তাই manual_review
        return { scanResult: 'manual_review', scanMessage: 'New APK: hash not found in VirusTotal or MalwareBazaar. Manual review required.', scannerName: 'System', scanDate: new Date() };

    } catch (err) {
        console.error('Scanner Error:', err.message);
        return { scanResult: 'manual_review', scanMessage: 'Scanner unavailable. Manual review required.', scannerName: 'System', scanDate: new Date() };
    } finally {
        inProgress.delete(apkHash);
    }
}

module.exports = { scanApk };