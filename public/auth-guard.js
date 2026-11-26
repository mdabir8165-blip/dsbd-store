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
            
            // 🆕 সাসপেন্ড রেসপন্স চেক
            if (data.code === 'ACCOUNT_SUSPENDED' || data.status === 'suspended') {
                const suspensionData = {
                    error: data.message || 'Account Suspended.',
                    ref: data.suspensionReference || 'none',
                    end: data.suspensionEnd || ''
                };
                
                // 🆕 টোকেন ক্লিয়ার করার আগেই ডাটা সেভ করো
                sessionStorage.setItem('dsbd_suspension_notice', JSON.stringify(suspensionData));
                
                localStorage.removeItem('dsbd_token');
                localStorage.removeItem('dsbd_user');
                sessionStorage.removeItem('admin_pin_verified'); // যদি থাকে
                
                window.location.replace('login.html');
                return;
            }
            
            // সাধারণ সেশন এক্সপায়ার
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