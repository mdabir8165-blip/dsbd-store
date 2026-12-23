const Settings = require('../models/Settings');
const axios = require('axios');
const FormData = require('form-data');

const VT_BASE = 'https://www.virustotal.com/api/v3';

// 🆕 hash lookup
async function lookupHash(apkHash, apiKey) {
    try {
        const res = await axios.get(`${VT_BASE}/files/${apkHash}`, {
            headers: { 'x-apikey': apiKey },
            timeout: 20000
        });
        return { found: true, data: res.data };
    } catch (err) {
        if (err.response && err.response.status === 404) return { found: false };
        throw err;
    }
}

// 🆕 APK আপলোড করে analysis id নেওয়া
async function uploadApk(apkBuffer, fileName, apiKey) {
    const form = new FormData();
    form.append('file', apkBuffer, { filename: fileName });
    const res = await axios.post(`${VT_BASE}/files`, form, {
        headers: { ...form.getHeaders(), 'x-apikey': apiKey },
        timeout: 60000,
        maxBodyLength: Infinity
    });
    return res.data.data.id; // analysis id
}

// 🆕 analysis রিপোর্ট আনা
async function getAnalysis(analysisId, apiKey) {
    const res = await axios.get(`${VT_BASE}/analyses/${analysisId}`, {
        headers: { 'x-apikey': apiKey },
        timeout: 20000
    });
    return res.data;
}

// 🆕 poll: completed না হওয়া পর্যন্ত অপেক্ষা
async function pollAnalysis(analysisId, apiKey, maxAttempts = 12, intervalMs = 15000) {
    for (let i = 0; i < maxAttempts; i++) {
        const data = await getAnalysis(analysisId, apiKey);
        const status = data?.data?.attributes?.status;
        if (status === 'completed') return data;
        await new Promise(r => setTimeout(r, intervalMs));
    }
    return null;
}

function interpretStats(stats) {
    const malicious = (stats?.malicious || 0) + (stats?.suspicious || 0);
    const total = Object.values(stats || {}).reduce((a, b) => a + b, 0) || 0;
    if (malicious > 0) {
        return { status: 'threat', message: `Threat detected: ${malicious}/${total} engines flagged this APK.`, total, malicious };
    }
    return { status: 'clean', message: `Scanned by VirusTotal: 0/${total} engines flagged.`, total, malicious: 0 };
}

// 🆕 মূল ফাংশন: hash lookup → না থাকলে upload+poll
async function scanApk(apkHash, apkBuffer, fileName) {
    try {
        const settings = await Settings.findOne();
        const engine = settings?.scannerEngine || 'virustotal';
        const apiKey = process.env.VIRUSTOTAL_API_KEY || settings?.virusTotalApiKey || '';

        console.log(`[SCAN] Engine: ${engine}, Hash: ${apkHash.substring(0, 16)}...`);

        if (engine === 'virustotal') {
            if (!apiKey) {
                return { status: 'failed', message: 'VirusTotal API key not configured. Manual review required.' };
            }

            // ১. hash lookup
            let lookup;
            try {
                lookup = await lookupHash(apkHash, apiKey);
            } catch (e) {
                console.error('[SCAN] Lookup error:', e.message);
                return { status: 'failed', message: 'VirusTotal unreachable. Manual review required.' };
            }

            if (lookup.found) {
                const stats = lookup.data?.data?.attributes?.last_analysis_stats;
                const r = interpretStats(stats);
                return { ...r, engine: 'virustotal' };
            }

            // ২. hash নেই → APK আপলোড
            if (!apkBuffer) {
                return { status: 'pending', message: 'New APK. Hash not found and file buffer missing. Manual review required.' };
            }

            let analysisId;
            try {
                analysisId = await uploadApk(apkBuffer, fileName || 'app.apk', apiKey);
            } catch (e) {
                console.error('[SCAN] Upload error:', e.message);
                return { status: 'failed', message: 'VirusTotal upload failed. Manual review required.' };
            }

            // ৩. poll
            const analysis = await pollAnalysis(analysisId, apiKey);
            if (!analysis) {
                return { status: 'scanning', message: 'VirusTotal analysis still in progress. Check again later.' };
            }

            const stats = analysis?.data?.attributes?.stats;
            const r = interpretStats(stats);
            return { ...r, engine: 'virustotal' };
        }

        if (engine === 'clamav') {
            return { status: 'pending', message: 'ClamAV not configured. Manual review required.', engine: 'clamav' };
        }

        return { status: 'pending', message: 'Manual scan required.', engine: 'manual' };

    } catch (err) {
        console.error('Scanner Error:', err.message);
        return { status: 'failed', message: 'Scanner unavailable. Manual review required.', engine: 'error' };
    }
}

module.exports = { scanApk };