const API_URL = 'https://dsbd-store.onrender.com';
let currentAppId = null;

document.addEventListener('DOMContentLoaded', () => {
    // URL থেকে ?id= বের করা
    const urlParams = new URLSearchParams(window.location.search);
    currentAppId = urlParams.get('id');

    if (!currentAppId) {
        alert("App ID not found!");
        window.location.href = 'index.html';
        return;
    }

    loadAppDetails(currentAppId);
});

function loadAppDetails(id) {
    const xhr = new XMLHttpRequest();
    xhr.open('GET', `${API_URL}/api/apps/${id}`);
    xhr.timeout = 60000;

    xhr.onload = function() {
        if (xhr.status === 200) {
            try {
                const app = JSON.parse(xhr.responseText);

                // UI আপডেট
                document.getElementById('loader').hidden = true;
                document.getElementById('content').hidden = false;
                document.getElementById('installContainer').hidden = false;

                document.getElementById('appName').textContent = app.name || 'Unknown App';
                document.getElementById('appDev').textContent = app.developerName || 'Unknown Developer';
                document.getElementById('appDesc').textContent = app.description || 'No description provided.';
                document.getElementById('appRating').textContent = app.rating ? app.rating.toFixed(1) : '0.0';
                document.getElementById('appDownloads').textContent = app.downloadsCount || '0';
                document.getElementById('appVersion').textContent = app.version || '1.0.0';
                document.getElementById('appPackage').textContent = app.packageName || 'N/A';

                // সাইজ কনভার্ট (বাইট থেকে MB)
                let sizeText = 'Unknown';
                if (app.size) {
                    let mb = (app.size / (1024 * 1024)).toFixed(1);
                    sizeText = mb + ' MB';
                }
                document.getElementById('appSize').textContent = sizeText;

                // আইকন
                if (app.iconUrl) {
                    let iconUrl = app.iconUrl;
                    if (!iconUrl.startsWith('http')) {
                        iconUrl = API_URL + (iconUrl.startsWith('/') ? '' : '/') + iconUrl;
                    }
                    document.getElementById('appIcon').src = iconUrl;
                } else {
                    document.getElementById('appIcon').style.display = 'none';
                    document.getElementById('iconFallback').style.display = 'flex';
                    document.getElementById('iconFallback').textContent = app.name ? app.name.charAt(0) : 'A';
                }

                // স্ক্যান স্ট্যাটাস
                if (app.scanResult === 'clean') {
                    document.getElementById('scanStatus').textContent = 'Scanned by DSBD Protect (Safe)';
                    document.getElementById('scanStatus').style.color = '#1e8e3e';
                } else if (app.scanResult === 'threat') {
                    document.getElementById('scanStatus').textContent = 'Warning: Threat Detected!';
                    document.getElementById('scanStatus').style.color = '#d93025';
                    document.getElementById('btnInstall').disabled = true;
                    document.getElementById('btnInstall').textContent = 'Blocked by DSBD Protect';
                }

            } catch (e) {
                showError('Failed to parse app data.');
            }
        } else {
            showError('App not found.');
        }
    };

    xhr.onerror = function() { showError('Network error.'); };
    xhr.ontimeout = function() { showError('Server timeout.'); };
    xhr.send();
}

function showError(msg) {
    document.getElementById('loader').innerHTML = `<p style="color:#d93025;">${msg}</p>`;
}

function downloadApp() {
    const btn = document.getElementById('btnInstall');
    btn.textContent = 'Starting Download...';
    btn.disabled = true;

    const xhr = new XMLHttpRequest();
    xhr.open('GET', `${API_URL}/api/apps/${currentAppId}`);

    // আপাতত আমরা ডাউনলোডের জন্য API কল করছি না, কারণ APK লিংক লাগবে
    // ভবিষ্যতে এখানে downloadsCount বাড়ানোর লজিক বসবে
    setTimeout(() => {
        alert("Download started! (APK download logic will be here)");
        btn.textContent = 'Download & Install';
        btn.disabled = false;
    }, 1000);
}