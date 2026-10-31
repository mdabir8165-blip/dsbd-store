const API_URL = 'https://dsbd-store.onrender.com';
let allApps = [];

document.addEventListener('DOMContentLoaded', () => {
    loadApps();
});

async function loadApps() {
    try {
        const res = await fetch(`${API_URL}/api/apps`);
        const data = await res.json();
        allApps = data.apps || [];
        
        // ডিফল্টভাবে Top Free দেখানো
        renderChart('top-free');
    } catch (err) {
        console.error(err);
        document.getElementById('chartList').innerHTML = '<p style="text-align:center; color:#d93025;">Failed to load apps.</p>';
    }
}

function switchTab(tab, el) {
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    el.classList.add('active');
    renderChart(tab);
}

function renderChart(type) {
    const list = document.getElementById('chartList');
    list.innerHTML = '';

    let filtered = [...allApps];

    // ডাটা ফিল্টারিং (যদি ডাটাবেসে ফিল্ড থাকে)
    if (type === 'top-free') {
        // সবচেয়ে বেশি ডাউনলোড
        filtered.sort((a, b) => (b.downloadsCount || 0) - (a.downloadsCount || 0));
    } else if (type === 'trending') {
        // সর্বোচ্চ রেটিং
        filtered.sort((a, b) => (b.rating || 0) - (a.rating || 0));
    } else if (type === 'new') {
        // নতুন (createdAt অনুযায়ী)
        filtered.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    } else if (type === 'games') {
        // গেমস ক্যাটাগরি (যদি থাকে)
        filtered = filtered.filter(app => app.category === 'Games');
    }

    if (filtered.length === 0) {
        list.innerHTML = '<p style="text-align:center; color:var(--text-muted); padding: 20px;">No apps found in this chart.</p>';
        return;
    }

    filtered.slice(0, 20).forEach((app, index) => {
        const item = document.createElement('div');
        item.className = 'chart-item';
        
        const initial = app.name ? app.name.charAt(0).toUpperCase() : 'A';
        const iconUrl = app.iconUrl ? (app.iconUrl.startsWith('http') ? app.iconUrl : `${API_URL}${app.iconUrl}`) : '';
        
        let ratingHtml = '';
        if (app.rating) {
            ratingHtml = `<span><span class="material-symbols-outlined">star</span> ${Number(app.rating).toFixed(1)}</span>`;
        }

        let sizeHtml = '';
        if (app.size) {
            sizeHtml = `<span>${(app.size / (1024 * 1024)).toFixed(1)} MB</span>`;
        }

        item.innerHTML = `
            ${iconUrl ? `<img src="${iconUrl}" class="chart-icon" onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';">` : ''}
            <div class="chart-icon-fallback" style="${iconUrl ? 'display:none;' : ''}">${initial}</div>
            <div class="chart-info">
                <div class="chart-name">${app.name}</div>
                <div class="chart-dev">${app.developerName || 'Unknown Developer'}</div>
                <div class="chart-stats">
                    ${ratingHtml}
                    ${sizeHtml}
                </div>
            </div>
            <button class="chart-btn">Install</button>
        `;

        // ক্লিক করলে ডিটেইলস পেজে যাবে
        item.onclick = () => window.location.href = `app-details.html?id=${app._id}`;

        list.appendChild(item);
    });
}