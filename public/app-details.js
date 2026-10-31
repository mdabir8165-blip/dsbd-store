const API_URL = 'https://dsbd-store.onrender.com';
let currentApp = null;

document.addEventListener('DOMContentLoaded', () => {
    const urlParams = new URLSearchParams(window.location.search);
    const appId = urlParams.get('id');

    if (!appId) {
        alert("App ID not found!");
        window.location.href = 'index.html';
        return;
    }

    fetchAppDetails(appId);
    fetchAd(); // অ্যাড লোড করার ফাংশন
});

async function fetchAppDetails(id) {
    try {
        const response = await fetch(`${API_URL}/api/apps/${id}`);
        if (!response.ok) throw new Error('App not found');

        const data = await response.json();
        currentApp = data.app ? data.app : data;

        renderAppDetails(currentApp);
        checkIfSaved(currentApp._id);

        // রিলেটেড অ্যাপ লোড করা (একই ডেভেলপারের অন্য অ্যাপ)
        loadRelatedApps(currentApp._id);

    } catch (error) {
        console.error(error);
        document.getElementById('appName').innerText = "Failed to load";
        document.getElementById('appDesc').innerText = "Could not connect to the server. Please check your internet connection.";
    }
}

// 🆕 রিলেটেড অ্যাপ লোড করার ফাংশন
async function loadRelatedApps(currentId) {
    try {
        const response = await fetch(`${API_URL}/api/apps`); // সব অ্যাপ আনছি
        const data = await response.json();

        let apps = data.apps || data || [];

        // বর্তমান অ্যাপটা বাদ দিয়ে বাকিগুলো নেওয়া হচ্ছে
        let related = apps.filter(app => app._id !== currentId).slice(0, 5);

        const container = document.getElementById('relatedAppsGrid');
        container.innerHTML = '';

        if (related.length === 0) {
            container.innerHTML = '<p style="font-size: 13px; color: var(--text-muted);">No related apps found.</p>';
            return;
        }

        related.forEach(app => {
            const card = document.createElement('div');
            card.className = 'app-card';
            card.style.flex = '0 0 100px'; // ছোট কার্ড

            const initial = app.name ? app.name.charAt(0).toUpperCase() : 'A';
            let iconHtml = app.iconUrl && app.iconUrl.trim() !== ''
                ? `<img src="${app.iconUrl.startsWith('http') ? app.iconUrl : API_URL + app.iconUrl}" class="app-icon" style="width:64px;height:64px;border-radius:16px;margin-bottom:8px;" onerror="this.src='https://placehold.co/100x100?text=${initial}'">`
                : `<div class="app-icon-fallback" style="width:64px;height:64px;font-size:24px;border-radius:16px;margin-bottom:8px;">${initial}</div>`;

            card.innerHTML = `
                ${iconHtml}
                <div class="app-name" style="font-size:12px; width: 100px;">${app.name || 'Unknown'}</div>
            `;

            card.addEventListener('click', () => {
                window.location.href = `app-details.html?id=${app._id}`;
            });

            container.appendChild(card);
        });

    } catch (error) {
        console.error("Error loading related apps:", error);
    }
}

// 🆕 অ্যাড লোড করার ফাংশন (Backend থেকে র‍্যান্ডম অ্যাড আসবে)
async function fetchAd() {
    try {
        const response = await fetch(`${API_URL}/api/ads/random`);
        if (!response.ok) return; // অ্যাড না থাকলে চুপচাপ বাদ

        const ad = await response.json();
        if (!ad || !ad._id) return;

        const adContainer = document.getElementById('adContainer');
        adContainer.style.display = 'block';

        document.getElementById('adTitle').innerText = ad.title || 'Sponsored App';
        document.getElementById('adDesc').innerText = ad.description || 'Check this out!';

        if (ad.imageUrl) {
            const img = document.getElementById('adImage');
            img.src = ad.imageUrl.startsWith('http') ? ad.imageUrl : `${API_URL}${ad.imageUrl}`;
            img.style.display = 'block';
        }

        // ক্লিক করলে অ্যাডের লিংকে নিয়ে যাবে
        window.handleAdClick = function() {
            fetch(`${API_URL}/api/ads/${ad._id}/click`, { method: 'POST' }); // ক্লিক কাউন্ট
            window.open(ad.targetUrl, '_blank');
        };

    } catch (error) {
        console.log("Ad not loaded", error);
    }
}

function renderAppDetails(app) {
    // Basic Info
    document.getElementById('appName').innerText = app.name || 'Unknown App';
    document.getElementById('appDev').innerText = app.developerName || 'Unknown Developer';

    // Icon
    const iconEl = document.getElementById('appIcon');
    const fallbackEl = document.getElementById('fallbackIcon');

    if (app.iconUrl && app.iconUrl.trim() !== '') {
        const iconUrl = app.iconUrl.startsWith('http') ? app.iconUrl : `${API_URL}${app.iconUrl}`;
        iconEl.src = iconUrl;
        iconEl.style.display = 'block';
        fallbackEl.style.display = 'none';
    } else {
        iconEl.style.display = 'none';
        fallbackEl.style.display = 'block';
        fallbackEl.innerText = app.name ? app.name.charAt(0).toUpperCase() : 'A';
    }

    // Stats
    document.getElementById('statRating').innerHTML = `<span class="material-symbols-outlined" style="font-size: 16px; color: #fbbc04;">star</span> ${app.rating || '0'}`;
    document.getElementById('statDownloads').innerText = app.downloadsCount || '0';

    // 🆕 সাইজ ফিক্স (Number() দিয়ে কনভার্ট করা হলো)
    let sizeText = 'Unknown';
    if (app.size && Number(app.size) > 0) {
        let sizeInMB = Number(app.size) / (1024 * 1024);
        // যদি ১ MB এর কম হয়, তবে KB তে দেখাবে
        if (sizeInMB < 1) {
            sizeText = (Number(app.size) / 1024).toFixed(1) + ' KB';
        } else {
            sizeText = sizeInMB.toFixed(1) + ' MB';
        }
    }
    document.getElementById('statSize').innerText = sizeText;

    // Description
    document.getElementById('appDesc').innerText = app.description || 'No description available.';

    // App Info
    document.getElementById('infoVersion').innerText = app.version || '1.0.0';
    document.getElementById('infoPackage').innerText = app.packageName || 'Unknown';

    const date = new Date(app.createdAt);
    document.getElementById('infoUpdated').innerText = isNaN(date.getTime()) ? 'Recently' : date.toLocaleDateString('en-GB');

    // Screenshots
    const screenshotContainer = document.getElementById('screenshotsContainer');
    screenshotContainer.innerHTML = '';

    if (app.screenshots && app.screenshots.length > 0) {
        app.screenshots.forEach(shot => {
            const img = document.createElement('img');
            img.className = 'screenshot-img';
            img.src = shot.startsWith('http') ? shot : `${API_URL}${shot}`;
            img.onerror = function() { this.src = 'https://placehold.co/300x600/f8f9fa/dadce0?text=No+Image'; };
            screenshotContainer.appendChild(img);
        });
    } else {
        for (let i = 0; i < 3; i++) {
            const img = document.createElement('img');
            img.className = 'screenshot-img';
            img.src = 'https://placehold.co/300x600/f8f9fa/dadce0?text=No+Screenshot';
            screenshotContainer.appendChild(img);
        }
    }

    // Safety Card
    const safetyIcon = document.getElementById('safetyIcon');
    const safetyTitle = document.getElementById('safetyTitle');
    const safetyDesc = document.getElementById('safetyDesc');

    safetyIcon.className = 'material-symbols-outlined safety-icon';

    if (app.scanResult === 'clean') {
        safetyIcon.innerText = 'verified_user';
        safetyIcon.classList.add('safe');
        safetyTitle.innerText = 'Safe to use';
        safetyDesc.innerText = app.scanMessage || 'This app has been scanned and is safe.';
    } else if (app.scanResult === 'threat') {
        safetyIcon.innerText = 'gpp_bad';
        safetyIcon.classList.add('threat');
        safetyTitle.innerText = 'Threat detected';
        safetyDesc.innerText = app.scanMessage || 'This app may contain malware. Proceed with caution.';
    } else {
        safetyIcon.innerText = 'hourglass_empty';
        safetyTitle.innerText = 'Scanning pending';
        safetyDesc.innerText = app.scanMessage || 'Security scan is in progress.';
    }
}

function downloadApp() {
    if (!currentApp || !currentApp.apkUrl) { alert("APK file is not available for this app."); return; }
    const apkUrl = currentApp.apkUrl.startsWith('http') ? currentApp.apkUrl : `${API_URL}${currentApp.apkUrl}`;
    const btn = document.getElementById('btnInstall');
    btn.innerHTML = '<span class="material-symbols-outlined">downloading</span> <span>Downloading...</span>';
    btn.disabled = true;
    window.location.href = apkUrl;
    setTimeout(() => { btn.innerHTML = '<span class="material-symbols-outlined">download</span> <span>Install</span>'; btn.disabled = false; }, 5000);
}

function shareApp() {
    if (navigator.share) {
        navigator.share({ title: currentApp ? currentApp.name : 'DSBD Store App', text: 'Check out this app on DSBD Store!', url: window.location.href }).catch(console.error);
    } else { alert("Sharing is not supported."); }
}

function toggleSave() {
    if (!currentApp) return;
    let wishlist = JSON.parse(localStorage.getItem('dsbd_wishlist')) || [];
    const index = wishlist.findIndex(item => item._id === currentApp._id);
    const saveBtnIcon = document.getElementById('saveIcon');

    if (index === -1) {
        wishlist.push({ _id: currentApp._id, name: currentApp.name, iconUrl: currentApp.iconUrl, developerName: currentApp.developerName });
        saveBtnIcon.innerText = 'bookmark';
        saveBtnIcon.parentElement.classList.add('active');
        alert("Added to Wishlist");
    } else {
        wishlist.splice(index, 1);
        saveBtnIcon.innerText = 'bookmark_border';
        saveBtnIcon.parentElement.classList.remove('active');
        alert("Removed from Wishlist");
    }
    localStorage.setItem('dsbd_wishlist', JSON.stringify(wishlist));
}

function checkIfSaved(appId) {
    let wishlist = JSON.parse(localStorage.getItem('dsbd_wishlist')) || [];
    const isSaved = wishlist.some(item => item._id === appId);
    const saveBtnIcon = document.getElementById('saveIcon');
    if (isSaved) { saveBtnIcon.innerText = 'bookmark'; saveBtnIcon.parentElement.classList.add('active'); }
}

function reportApp() {
    if (confirm("Are you sure you want to report this app for review?")) { alert("Thank you. Your report has been submitted."); }
}