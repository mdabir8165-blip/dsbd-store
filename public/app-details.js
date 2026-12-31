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
        loadRelatedApps(currentApp._id);

    } catch (error) {
        console.error(error);
        document.getElementById('appName').innerText = "Failed to load";
        document.getElementById('appDesc').innerText = "Could not connect to the server. Please check your internet connection.";
    }
}

async function loadRelatedApps(currentId) {
    try {
        const response = await fetch(`${API_URL}/api/apps`);
        const data = await response.json();
        let apps = data.apps || data || [];
        let related = apps.filter(app => app._id !== currentId).slice(0, 5);

        const container = document.getElementById('relatedAppsGrid');
        if (!container) return; // যদি এই ডিভ না থাকে তবে ক্র্যাশ করবে না

        container.innerHTML = '';

        if (related.length === 0) {
            container.innerHTML = '<p style="font-size: 13px; color: var(--text-muted);">No related apps found.</p>';
            return;
        }

        related.forEach(app => {
            const card = document.createElement('div');
            card.className = 'app-card';
            card.style.flex = '0 0 100px';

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

async function fetchAd() {
    try {
        const response = await fetch(`${API_URL}/api/ads/random`);
        if (!response.ok) return;

        const ad = await response.json();
        if (!ad || !ad._id) return;

        const adContainer = document.getElementById('adContainer');
        if (!adContainer) return;
        
        adContainer.style.display = 'block';

        document.getElementById('adTitle').innerText = ad.title || 'Sponsored App';
        document.getElementById('adDesc').innerText = ad.description || 'Check this out!';

        if (ad.imageUrl) {
            const img = document.getElementById('adImage');
            img.src = ad.imageUrl.startsWith('http') ? ad.imageUrl : `${API_URL}${ad.imageUrl}`;
            img.style.display = 'block';
        }

        window.handleAdClick = function() {
            fetch(`${API_URL}/api/ads/${ad._id}/click`, { method: 'POST' });
            window.open(ad.targetUrl, '_blank');
        };

    } catch (error) {
        console.log("Ad not loaded", error);
    }
}

function renderAppDetails(app) {
    document.getElementById('appName').innerText = app.name || 'Unknown App';
    document.getElementById('appDev').innerText = app.developerName || 'Unknown Developer';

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

    document.getElementById('statRating').innerHTML = `<span class="material-symbols-outlined" style="font-size: 16px; color: #fbbc04;">star</span> ${app.rating || '0'}`;
    document.getElementById('statDownloads').innerText = app.downloadsCount || '0';

    let sizeText = 'Unknown';
    if (app.size && Number(app.size) > 0) {
        let sizeInMB = Number(app.size) / (1024 * 1024);
        sizeText = sizeInMB < 1 ? (Number(app.size) / 1024).toFixed(1) + ' KB' : sizeInMB.toFixed(1) + ' MB';
    }
    document.getElementById('statSize').innerText = sizeText;


    // About this app (Read more logic)
    const descEl = document.getElementById('appDesc');
    const readMoreBtn = document.getElementById('readMoreBtn');
    descEl.innerText = app.description || 'No description available.';
    
    // যদি লেখা ১৫০ অক্ষরের বেশি হয়, তবে Read More দেখাবে
    if ((app.description || '').length > 150) {
        readMoreBtn.style.display = 'inline-block';
    } else {
        readMoreBtn.style.display = 'none';
    }

    document.getElementById('infoVersion').innerText = app.version || '1.0.0';
    document.getElementById('infoPackage').innerText = app.packageName || 'Unknown';

    const date = new Date(app.createdAt);
    document.getElementById('infoUpdated').innerText = isNaN(date.getTime()) ? 'Recently' : date.toLocaleDateString('en-GB');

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

     const safetyIcon = document.getElementById('safetyIcon');
    const safetyTitle = document.getElementById('safetyTitle');
    const safetyDesc = document.getElementById('safetyDesc');
    safetyIcon.className = 'material-symbols-outlined safety-icon';

    if (app.scanResult === 'clean') {
        safetyIcon.innerText = 'verified_user';
        safetyIcon.classList.add('safe');
        safetyTitle.innerText = 'Known threats not detected';
        safetyDesc.innerText = app.scanMessage || 'This APK was scanned and no known threats were detected.';
    } else if (app.scanResult === 'infected') {
        safetyIcon.innerText = 'gpp_bad';
        safetyIcon.classList.add('threat');
        safetyTitle.innerText = 'Threat detected';
        safetyDesc.innerText = app.scanMessage || 'This APK was flagged as malware. Do not install.';
    } else if (app.scanResult === 'manual_review') {
        safetyIcon.innerText = 'hourglass_empty';
        safetyTitle.innerText = 'Manual security review required';
        safetyDesc.innerText = app.scanMessage || 'This APK has not been fully scanned. Proceed with caution.';
    } else {
        safetyIcon.innerText = 'hourglass_empty';
        safetyTitle.innerText = 'Scan in progress';
        safetyDesc.innerText = app.scanMessage || 'Security scan is running. Check back later.';
    }

}

// 🆕 ডাউনলোড এবং ইনস্টল লজিক (ফাইনাল)
function downloadApp() {
    if (!currentApp || !currentApp.apkUrl) { 
        alert("APK file is not available for this app."); 
        return; 
    }

    // ১. ডাউনলোড হিস্ট্রি সেভ করা (যদি ইউজার টগল অন রাখে)
    const privacyPrefs = JSON.parse(localStorage.getItem('dsbd_privacy')) || { saveHistory: true };
    if (privacyPrefs.saveHistory !== false) {
        let history = JSON.parse(localStorage.getItem('dsbd_downloads')) || [];
        history = history.filter(a => a._id !== currentApp._id); // ডুপ্লিকেট বাদ
        history.unshift({
            _id: currentApp._id,
            name: currentApp.name,
            iconUrl: currentApp.iconUrl,
            developerName: currentApp.developerName || 'Developer',
            downloadDate: new Date().toLocaleDateString()
        });
        localStorage.setItem('dsbd_downloads', JSON.stringify(history));
    }

    // ২. ইনস্টল করা অ্যাপের লিস্টে সেভ করা (Manage Apps পেজের জন্য)
    let installedApps = JSON.parse(localStorage.getItem('dsbd_installed_apps')) || [];
    if (!installedApps.find(a => a._id === currentApp._id)) {
        installedApps.push({
            _id: currentApp._id,
            name: currentApp.name,
            iconUrl: currentApp.iconUrl,
            developerName: currentApp.developerName
        });
        localStorage.setItem('dsbd_installed_apps', JSON.stringify(installedApps));
    }

    // ৩. APK ডাউনলোড শুরু করা
    const apkUrl = currentApp.apkUrl.startsWith('http') ? currentApp.apkUrl : `${API_URL}${currentApp.apkUrl}`;
    const btn = document.getElementById('btnInstall');
    btn.innerHTML = '<span class="material-symbols-outlined">downloading</span> <span>Downloading...</span>';
    btn.disabled = true;
    
    window.location.href = apkUrl;
    
    setTimeout(() => { 
        btn.innerHTML = '<span class="material-symbols-outlined">download</span> <span>Install</span>'; 
        btn.disabled = false; 
    }, 5000);
}

function shareApp() {
    if (navigator.share) {
        navigator.share({ title: currentApp ? currentApp.name : 'DSBD Store App', text: 'Check out this app on DSBD Store!', url: window.location.href }).catch(console.error);
    } else { 
        alert("Sharing is not supported on this browser."); 
    }
}

function toggleSave() {
    if (!currentApp) return;
    let wishlist = JSON.parse(localStorage.getItem('dsbd_wishlist')) || [];
    const index = wishlist.findIndex(item => item._id === currentApp._id);
    const saveBtnIcon = document.getElementById('saveIcon');

    if (index === -1) {
        wishlist.push({ 
            _id: currentApp._id, 
            name: currentApp.name, 
            iconUrl: currentApp.iconUrl, 
            developerName: currentApp.developerName 
        });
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
    if (isSaved) { 
        saveBtnIcon.innerText = 'bookmark'; 
        saveBtnIcon.parentElement.classList.add('active'); 
    }
}

function reportApp() {
    if (!currentApp || !currentApp._id) return;
    window.location.href = `report.html?appId=${currentApp._id}`;
}

// 🆕 Read More টগল ফাংশন
function toggleDescription() {
    const descEl = document.getElementById('appDesc');
    const btn = document.getElementById('readMoreBtn');
    
    if (descEl.style.webkitLineClamp === '3') {
        descEl.style.webkitLineClamp = 'unset';
        descEl.style.display = 'block';
        btn.innerText = 'Read less';
    } else {
        descEl.style.webkitLineClamp = '3';
        descEl.style.display = '-webkit-box';
        btn.innerText = 'Read more';
    }
}