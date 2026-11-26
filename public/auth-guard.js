document.addEventListener('DOMContentLoaded', async () => {
    const token = localStorage.getItem('dsbd_token');
    const API_URL = 'https://dsbd-store.onrender.com';
    
    if (!token) return;

    try {
        const response = await fetch(`${API_URL}/api/auth/verify`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        if (response.status === 403 || response.status === 401) {
            const data = await response.json();
            
            if (data.code === 'ACCOUNT_SUSPENDED' || data.status === 'suspended') {
                // টোকেন ক্লিয়ার করা
                localStorage.removeItem('dsbd_token');
                localStorage.removeItem('dsbd_user');
                
                // 🆕 সরাসরি ইউআরএল-এ ডাটা পাঠানো (কোনো টিকিট ছাড়া)
                const msg = encodeURIComponent(data.message || 'Account Suspended.');
                const end = encodeURIComponent(data.suspensionEnd || '');
                const ref = encodeURIComponent(data.suspensionReference || 'none');
                
                window.location.replace(`login.html?error=${msg}&end=${end}&ref=${ref}`);
                return;
            }
            
            if (response.status === 401) {
                localStorage.removeItem('dsbd_token');
                localStorage.removeItem('dsbd_user');
                window.location.replace('login.html?error=' + encodeURIComponent(data.message || 'Session expired.'));
                return;
            }
        }
    } catch (err) {
        console.error('Auth verification failed:', err);
    }
});