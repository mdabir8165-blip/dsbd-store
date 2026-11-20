const API_URL = 'https://dsbd-store.onrender.com';

document.addEventListener('DOMContentLoaded', () => {
    loadApps();
});

async function loadApps() {
    try {
        const response = await fetch(`${API_URL}/api/apps`);
        if (!response.ok) throw new Error('Failed to load');

        const data = await response.json();
        const apps = data.apps || [];

        console.log("APPS FOUND:", apps.length);

        // ট্রেন্ডিং স্ক্রল
        renderHorizontalScroll(apps.slice(0, 5), 'trendingScroll');

        // নতুন অ্যাপ গ্রিড
        renderGrid(apps.slice(0, 8), 'newAppsGrid');

        // এডিটরস চয়েস
        renderGrid(apps.slice(0, 4), 'editorChoiceGrid');

    } catch (error) {
        console.error(error);
        document.getElementById('newAppsGrid').innerHTML = '<p style="grid-column: 1/-1; text-align: center; color: #5f6368;">Failed to load apps.</p>';
    }
}

function renderHorizontalScroll(apps, containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;

    container.innerHTML = '';

    if (apps.length === 0) {
        container.innerHTML = '<p style="color: #5f6368;">No apps available.</p>';
        return;
    }

    apps.forEach(app => {
        container.appendChild(createAppCard(app));
    });
}

function renderGrid(apps, containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;

    container.innerHTML = '';

    if (apps.length === 0) {
        container.innerHTML = '<p style="grid-column: 1/-1; text-align: center; color: #5f6368;">No apps available.</p>';
        return;
    }

    apps.forEach(app => {
        container.appendChild(createAppCard(app));
    });
}

function createAppCard(app) {
    const card = document.createElement('div');
    card.className = 'app-card';

    const initial = app.name ? app.name.charAt(0).toUpperCase() : 'A';
    let iconHtml = '';

    if (app.iconUrl) {
        const url = app.iconUrl.startsWith('http') ? app.iconUrl : `${API_URL}${app.iconUrl}`;
        iconHtml = `<img src="${url}" class="app-icon" alt="${app.name}" onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';">`;
        iconHtml += `<div class="app-icon-fallback" style="display: none;">${initial}</div>`;
    } else {
        iconHtml = `<div class="app-icon-fallback">${initial}</div>`;
    }

    card.innerHTML = `
        ${iconHtml}
        <div class="app-name">${app.name || 'Unknown'}</div>
    `;

    card.addEventListener('click', () => {
        window.location.href = `app-details.html?id=${app._id}`;
    });

    return card;
}


