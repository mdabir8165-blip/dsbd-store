const API_URL = 'https://dsbd-store.onrender.com';
let allApps = []; 
let currentFilter = 'all';
let currentQuery = '';

const searchInput = document.getElementById('searchInput');
const suggestionsBox = document.getElementById('suggestionsBox');
const searchResults = document.getElementById('searchResults');
const resultsTitle = document.getElementById('resultsTitle');

document.addEventListener('DOMContentLoaded', () => {
    loadApps();
    injectVoiceUI(); // ভয়েস UI তৈরি
    
    // সার্চ ইনপুট ইভেন্ট
    searchInput.addEventListener('input', handleSearchInput);
    searchInput.addEventListener('focus', handleSearchInput);
    
    // বাইরে ক্লিক করলে সাজেশন বন্ধ
    document.addEventListener('click', (e) => {
        if (!suggestionsBox.contains(e.target) && e.target !== searchInput) {
            suggestionsBox.classList.remove('active');
        }
    });

    // হোম পেজ থেকে ?voice=true আসলে অটো ভয়েস চালু
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get('voice') === 'true') {
        setTimeout(() => startVoiceSearch(), 500);
    }
});

// অ্যাপ লোড
async function loadApps() {
    try {
        const res = await fetch(`${API_URL}/api/apps`);
        const data = await res.json();
        allApps = data.apps || [];
        showRecentSearches();
    } catch (err) {
        console.error(err);
        searchResults.innerHTML = '<p style="grid-column:1/-1; text-align:center; color:#d93025;">Failed to load apps.</p>';
    }
}

// সার্চ ইনপুট হ্যান্ডলিং
function handleSearchInput() {
    const query = searchInput.value.trim().toLowerCase();
    currentQuery = query;

    if (query === '') {
        suggestionsBox.classList.remove('active');
        if (currentFilter === 'all') {
            showRecentSearches();
        } else {
            filterByCategory(currentFilter);
        }
        return;
    }

    const matches = allApps.filter(app => 
        app.name && app.name.toLowerCase().includes(query)
    );

    if (matches.length > 0) {
        suggestionsBox.classList.add('active');
        suggestionsBox.innerHTML = '';
        matches.slice(0, 5).forEach(app => {
            const item = document.createElement('div');
            item.className = 'suggestion-item';
            
            let iconUrl = app.iconUrl ? (app.iconUrl.startsWith('http') ? app.iconUrl : `${API_URL}${app.iconUrl}`) : '';
            const initial = app.name.charAt(0).toUpperCase();
            
            let iconHtml = iconUrl 
                ? `<img src="${iconUrl}" class="sug-icon" onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';"><div class="sug-fallback" style="display:none;">${initial}</div>`
                : `<div class="sug-fallback">${initial}</div>`;
            
            item.innerHTML = `${iconHtml}<div class="sug-text">${app.name}</div>`;
            
            item.addEventListener('click', () => {
                window.location.href = `app-details.html?id=${app._id}`;
            });
            
            suggestionsBox.appendChild(item);
        });
    } else {
        suggestionsBox.classList.remove('active');
    }
    
    const filtered = matches.filter(app => currentFilter === 'all' || app.category === currentFilter);
    renderResults(filtered, `${matches.length} results found`);
}

// ফিল্টার
function setFilter(category, el) {
    document.querySelectorAll('.filter-chip').forEach(c => c.classList.remove('active'));
    el.classList.add('active');
    currentFilter = category;

    if (currentQuery !== '') {
        const matches = allApps.filter(app => 
            app.name && app.name.toLowerCase().includes(currentQuery)
        );
        const filtered = matches.filter(app => currentFilter === 'all' || app.category === currentFilter);
        renderResults(filtered, `${filtered.length} results found`);
    } else {
        if (category === 'all') {
            showRecentSearches();
        } else {
            filterByCategory(category);
        }
    }
}

function filterByCategory(category) {
    const filtered = allApps.filter(app => app.category === category);
    renderResults(filtered, `${filtered.length} apps in ${category}`);
}

// সাম্প্রতিক সার্চ
function showRecentSearches() {
    resultsTitle.textContent = 'Recent Searches';
    const recent = JSON.parse(localStorage.getItem('dsbd_recent_searches') || '[]');
    
    if (recent.length === 0) {
        searchResults.innerHTML = '<p style="grid-column:1/-1; text-align:center; color:#5f6368; padding:20px;">No recent searches. Start typing to search.</p>';
        return;
    }

    searchResults.innerHTML = '';
    recent.slice(0, 6).forEach(term => {
        const chip = document.createElement('div');
        chip.style.cssText = 'background:var(--surface); padding:8px 16px; border-radius:20px; font-size:14px; cursor:pointer; color:var(--text);';
        chip.textContent = term;
        chip.onclick = () => {
            searchInput.value = term;
            handleSearchInput();
        };
        searchResults.appendChild(chip);
    });
}

// রেজাল্ট রেন্ডার
function renderResults(apps, title) {
    resultsTitle.textContent = title;
    searchResults.innerHTML = '';

    if (apps.length === 0) {
        searchResults.innerHTML = '<p style="grid-column:1/-1; text-align:center; color:#5f6368; padding:20px;">No apps found.</p>';
        return;
    }

    apps.forEach(app => {
        const card = document.createElement('div');
        card.className = 'app-card';
        const initial = app.name.charAt(0).toUpperCase();
        let iconUrl = app.iconUrl ? (app.iconUrl.startsWith('http') ? app.iconUrl : `${API_URL}${app.iconUrl}`) : '';
        
        card.innerHTML = `
            ${iconUrl ? `<img src="${iconUrl}" class="app-icon" onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';">` : ''}
            <div class="app-icon-fallback" style="${iconUrl ? 'display:none;' : ''}">${initial}</div>
            <div class="app-name">${app.name}</div>
        `;

        card.onclick = () => {
            if (currentQuery) {
                let recent = JSON.parse(localStorage.getItem('dsbd_recent_searches') || '[]');
                recent = recent.filter(r => r !== currentQuery);
                recent.unshift(currentQuery);
                recent = recent.slice(0, 10);
                localStorage.setItem('dsbd_recent_searches', JSON.stringify(recent));
            }
            window.location.href = `app-details.html?id=${app._id}`;
        };
        searchResults.appendChild(card);
    });
}

// ==========================================
// কাস্টম ভয়েস সার্চ UI (Android + Laptop)
// ==========================================

// ভয়েস UI তৈরি
function injectVoiceUI() {
    const voiceModalHtml = `
      <div id="voiceModal" style="position: fixed; inset: 0; background: rgba(0,0,0,0.9); z-index: 9999; display: none; flex-direction: column; align-items: center; justify-content: center; color: white; font-family: sans-serif;">
        <div style="position: absolute; top: 20px; left: 20px; cursor: pointer;" onclick="closeVoiceUI()">
          <span class="material-symbols-outlined" style="font-size: 32px;">close</span>
        </div>
        <div style="position: relative; width: 120px; height: 120px; border-radius: 50%; background: rgba(26, 115, 232, 0.2); display: flex; align-items: center; justify-content: center; margin-bottom: 40px;">
          <div id="voicePulse" style="position: absolute; width: 100%; height: 100%; border-radius: 50%; background: #1a73e8; animation: pulse 1.5s infinite;"></div>
          <span class="material-symbols-outlined" style="font-size: 56px; color: white; z-index: 1;">mic</span>
        </div>
        <h2 id="voiceStatusText" style="font-size: 24px; margin-bottom: 10px;">Listening...</h2>
        <p id="voicePartialText" style="font-size: 16px; color: #aaa; min-height: 24px;">Speak now</p>
      </div>
      <style>
        @keyframes pulse {
          0% { transform: scale(1); opacity: 0.8; }
          50% { transform: scale(1.5); opacity: 0; }
          100% { transform: scale(1); opacity: 0; }
        }
      </style>
    `;
    document.body.insertAdjacentHTML('beforeend', voiceModalHtml);
}

// গ্লোবাল ভেরিয়েবল
let browserRecognition = null;

// ভয়েস UI ওপেন
function openVoiceUI() {
    document.getElementById('voiceModal').style.display = 'flex';
    document.getElementById('voiceStatusText').textContent = 'Listening...';
    document.getElementById('voicePartialText').textContent = 'Speak now';
    
    const language = navigator.language.includes('bn') ? 'bn-BD' : 'en-US';

    // ১. মোবাইল (WebView) হলে AndroidVoice ব্যবহার
    if (window.AndroidVoice && window.AndroidVoice.startVoiceSearch) {
        window.AndroidVoice.startVoiceSearch(language);
    } 
    // ২. ল্যাপটপ (Chrome) হলে Web Speech API ব্যবহার
    else if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        browserRecognition = new SpeechRecognition();
        browserRecognition.lang = language;
        browserRecognition.interimResults = true;
        browserRecognition.maxAlternatives = 1;

        browserRecognition.onstart = function() {
            document.getElementById('voiceStatusText').textContent = 'Listening...';
        };

        browserRecognition.onresult = function(event) {
            const transcript = event.results[0][0].transcript;
            document.getElementById('voicePartialText').textContent = transcript;
            
            // ফাইনাল রেজাল্ট হলে সার্চ বক্সে বসানো
            if (event.results[0].isFinal) {
                window.onVoiceResult(transcript);
            }
        };

        browserRecognition.onerror = function(event) {
            window.onVoiceError(event.error);
        };

        browserRecognition.onend = function() {
            // যদি রেজাল্ট না আসে, তবু UI বন্ধ করে দাও
            setTimeout(() => {
                if (document.getElementById('voiceModal').style.display === 'flex') {
                    closeVoiceUI();
                }
            }, 1000);
        };

        browserRecognition.start();
    } 
    // ৩. কোনো সাপোর্ট নেই
    else {
        document.getElementById('voiceStatusText').textContent = 'Voice not supported';
        setTimeout(closeVoiceUI, 2000);
    }
}

// ভয়েস UI বন্ধ
function closeVoiceUI() {
    document.getElementById('voiceModal').style.display = 'none';
    
    if (window.AndroidVoice && window.AndroidVoice.stopVoiceSearch) {
        window.AndroidVoice.stopVoiceSearch();
    }
    
    if (browserRecognition) {
        browserRecognition.stop();
        browserRecognition = null;
    }
}

// সার্চ বারের মাইক থেকে কল হবে
function startVoiceSearch() {
    openVoiceUI();
}

// ==========================================
// Android থেকে কল করা হবে (JS Bridge)
// ==========================================
window.onVoiceStatus = function(status, text) {
    if (status === 'listening') {
        document.getElementById('voiceStatusText').textContent = 'Listening...';
        if (text) document.getElementById('voicePartialText').textContent = text;
    } else if (status === 'processing') {
        document.getElementById('voiceStatusText').textContent = 'Processing...';
    }
};

window.onVoiceResult = function(text) {
    closeVoiceUI();
    document.getElementById('searchInput').value = text;
    handleSearchInput();
};

window.onVoiceError = function(error) {
    document.getElementById('voiceStatusText').textContent = 'Error: ' + error;
    setTimeout(closeVoiceUI, 2000);
};