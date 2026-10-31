const API_URL = 'https://dsbd-store.onrender.com';
let currentAppData = null;

document.addEventListener('DOMContentLoaded', () => {
    const urlParams = new URLSearchParams(window.location.search);
    const appId = urlParams.get('id');

    if (!appId) {
        window.location.href = 'index.html';
        return;
    }

    loadApp(appId);
});

async function loadApp(id) {
    try {
        const response = await fetch(`${API_URL}/api/apps/${id}`);
        if (!response.ok) throw new Error('Failed to load');
        
        const app = await response.json();
        currentAppData = app;

        document.getElementById('loader').style.display = 'none';
        document.getElementById('content').style.display = 'block';

        // হেডার
        document.getElementById('appName').textContent = app.name || 'Unknown App';
        document.getElementById('appDev').textContent = app.developerName || 'Unknown Developer';
        
        if (app.iconUrl) {
            const iconUrl = app.iconUrl.startsWith('http') ? app.iconUrl : `${API_URL}${app.iconUrl}`;
            document.getElementById('appIcon').src = iconUrl;
        } else {
            document.getElementById('appIcon').style.display = 'none';
            const fallback = document.getElementById('iconFallback');
            fallback.style.display = 'flex';
            fallback.textContent = app.name ? app.name.charAt(0).toUpperCase() : 'A';
        }

        // স্ট্যাটস (ডাটা ড্রিভেন)
        if (app.rating && app.rating > 0) {
            document.getElementById('appRating').innerHTML = `${Number(app.rating).toFixed(1)} <span class="material-symbols-outlined" style="font-size:14px; color:#fbbc04;">star</span>`;
        } else {
            document.getElementById('appRating').textContent = 'No ratings';
        }
        
        const downloads = Number(app.downloadsCount || 0);
        document.getElementById('appDownloads').textContent = downloads > 0 ? downloads : '0';

        if (app.size && app.size > 0) {
            document.getElementById('appSize').textContent = `${(app.size / (1024 * 1024)).toFixed(1)} MB`;
        } else {
            document.getElementById('appSize').textContent = 'Unknown';
        }

        // স্ক্রিনশট
        if (app.screenshots && app.screenshots.length > 0) {
            document.getElementById('screenshotsSection').style.display = 'block';
            const slider = document.getElementById('screenshotsSlider');
            slider.innerHTML = '';
            app.screenshots.forEach(img => {
                const url = img.startsWith('http') ? img : `${API_URL}${img}`;
                slider.innerHTML += `<img src="${url}" alt="Screenshot">`;
            });
        }

        // ডেসক্রিপশন
        document.getElementById('appDesc').textContent = app.description || 'No description available.';

        // ইনফো
        document.getElementById('infoVersion').textContent = app.version || '1.0.0';
        document.getElementById('infoPackage').textContent = app.packageName || 'Unknown';
        if (app.createdAt) {
            document.getElementById('infoUpdated').textContent = new Date(app.createdAt).toLocaleDateString('en-GB');
        }

        // সেফটি কার্ড (ডাটাবেস অনুযায়ী)
        updateSafetyCard(app);

    } catch (error) {
        console.error(error);
        document.getElementById('loader').textContent = 'Failed to load app details.';
    }
}

function updateSafetyCard(app) {
    const card = document.getElementById('safetyCard');
    const icon = document.getElementById('safetyIcon');
    const title = document.getElementById('safetyTitle');
    const text = document.getElementById('safetyText');

    if (app.scanResult === 'clean') {
        card.style.background = '#e6f4ea';
        icon.style.color = '#1e8e3e';
        icon.textContent = 'verified_user';
        title.style.color = '#1e8e3e';
        title.textContent = 'Safe to install';
        text.style.color = '#137333';
        text.textContent = 'Scanned by DSBD Protect. No threats found.';
    } else if (app.scanResult === 'threat') {
        card.style.background = '#fce8e6';
        icon.style.color = '#d93025';
        icon.textContent = 'dangerous';
        title.style.color = '#d93025';
        title.textContent = 'Threat detected';
        text.style.color = '#a50e0e';
        text.textContent = 'This app may be unsafe.';
        
        document.getElementById('mainInstallBtn').disabled = true;
        document.getElementById('mainInstallBtn').textContent = 'Blocked';
        document.querySelector('.store-sticky-install button').disabled = true;
        document.querySelector('.store-sticky-install button').textContent = 'Blocked';
    } else {
        card.style.background = '#f1f3f4';
        icon.style.color = '#5f6368';
        icon.textContent = 'hourglass_empty';
        title.style.color = '#5f6368';
        title.textContent = 'Scanning pending';
        text.style.color = '#5f6368';
        text.textContent = 'Security scan is in progress.';
    }
}

function downloadApp() {
    if (!currentAppData) return;
    
    if (currentAppData.apkUrl) {
        const url = currentAppData.apkUrl.startsWith('http') ? currentAppData.apkUrl : `${API_URL}${currentAppData.apkUrl}`;
        window.location.href = url;
    } else {
        alert('APK file not available.');
    }
}

function shareApp() {
    if (navigator.share && currentAppData) {
        navigator.share({
            title: currentAppData.name,
            url: window.location.href
        }).catch(() => {});
    }
}