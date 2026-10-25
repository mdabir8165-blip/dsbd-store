const API_URL = 'https://dsbd-store.onrender.com';

document.addEventListener('DOMContentLoaded', () => {
    initDropdown();
    checkAuthState();
    loadApps();
});

function initDropdown() {
    const btn = document.getElementById('profileBtn');
    const menu = document.getElementById('profileMenu');
    const backdrop = document.getElementById('backdrop');

    if (!btn || !menu || !backdrop) return;

    btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const isOpen = menu.classList.contains('is-open');
        if (isOpen) {
            closeMenu();
        } else {
            backdrop.hidden = false;
            setTimeout(() => backdrop.classList.add('is-visible'), 10);
            menu.classList.add('is-open');
        }
    });

    backdrop.addEventListener('click', closeMenu);

    function closeMenu() {
        menu.classList.remove('is-open');
        backdrop.classList.remove('is-visible');
        setTimeout(() => backdrop.hidden = true, 200);
    }

    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', () => {
            localStorage.removeItem('dsbd_token');
            localStorage.removeItem('dsbd_user');
            window.location.reload();
        });
    }
}

function checkAuthState() {
    const token = localStorage.getItem('dsbd_token');
    const userStr = localStorage.getItem('dsbd_user');
    
    const menuGuest = document.getElementById('menuGuest');
    const menuUser = document.getElementById('menuUser');
    const menuName = document.getElementById('menuName');
    const menuEmail = document.getElementById('menuEmail');
    const heroTitle = document.getElementById('heroTitle');
    const menuDevBtn = document.getElementById('menuDevBtn');

    if (token && userStr) {
        const user = JSON.parse(userStr);
        menuGuest.hidden = true;
        menuUser.hidden = false;
        
        menuName.textContent = user.name || 'User';
        menuEmail.textContent = user.email || '';
        if (heroTitle) heroTitle.textContent = `Welcome, ${user.name.split(' ')[0]} 👋`;

        if (user.role === 'admin' || user.role === 'developer') {
            if (menuDevBtn) menuDevBtn.hidden = false;
        } else {
            if (menuDevBtn) menuDevBtn.hidden = true;
        }
    } else {
        menuGuest.hidden = false;
        menuUser.hidden = true;
        menuName.textContent = 'Guest User';
        menuEmail.textContent = 'Not signed in';
        if (heroTitle) heroTitle.textContent = 'Welcome 👋';
    }
}

function loadApps() {
    const grid = document.getElementById('appGrid');
    if (!grid) return;

    const xhr = new XMLHttpRequest();
    xhr.open('GET', `${API_URL}/api/apps`);
    xhr.timeout = 60000;
    
    xhr.onload = function() {
        try {
            const data = JSON.parse(xhr.responseText);
            let apps = data.apps || [];
            grid.innerHTML = '';

            if (apps.length === 0) {
                grid.innerHTML = '<p style="color:#5f6368; text-align:center; padding:20px; width:100%;">No apps yet. Developers can upload soon!</p>';
                return;
            }

            apps.forEach(app => {
                const card = document.createElement('div');
                card.className = 'app-card';

                let iconUrl = '';
                if (app.iconUrl) {
                    if (app.iconUrl.startsWith('http')) {
                        iconUrl = app.iconUrl;
                    } else {
                        iconUrl = API_URL + (app.iconUrl.startsWith('/') ? '' : '/') + app.iconUrl;
                    }
                }

                const initial = app.name ? app.name.charAt(0).toUpperCase() : 'A';
                
                let html = '';
                if (iconUrl) {
                    html += `<img src="${iconUrl}" class="app-icon" onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';">`;
                    html += `<div class="app-icon-fallback" style="display:none;">${initial}</div>`;
                } else {
                    html += `<div class="app-icon-fallback">${initial}</div>`;
                }
                html += `<div class="app-name">${app.name || 'Unknown'}</div>`;

                card.innerHTML = html;
                card.addEventListener('click', () => {
                    window.location.href = `app-details.html?id=${app._id}`;
                });
                grid.appendChild(card);
            });

        } catch (e) {
            grid.innerHTML = '<p style="color:#d93025; text-align:center; padding:20px; width:100%;">Failed to load apps.</p>';
        }
    };
    
    xhr.onerror = function() {
        grid.innerHTML = '<p style="color:#d93025; text-align:center; padding:20px; width:100%;">Cannot connect to server. Retrying...</p>';
        setTimeout(loadApps, 3000);
    };
    
    xhr.send();
}