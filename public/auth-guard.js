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
            
            // 🆕 সাসপেন্ড হলে টিকিট তৈরি করে পাঠানো
            if (data.code === 'ACCOUNT_SUSPENDED' || data.status === 'suspended') {
                try {
                    const ticketRes = await fetch(`${API_URL}/api/auth/suspension-notice`, {
                        method: 'POST',
                        headers: { 'Authorization': `Bearer ${token}` }
                    });
                    
                    if (ticketRes.ok) {
                        const ticketData = await ticketRes.json();
                        localStorage.removeItem('dsbd_token');
                        localStorage.removeItem('dsbd_user');
                        // টিকিট নিয়ে লগইনে রিডাইরেক্ট
                        window.location.replace(`login.html?notice=${encodeURIComponent(ticketData.ticket)}`);
                        return;
                    }
                } catch (e) {
                    console.error("Ticket generation failed", e);
                }
                
                // টিকিট ফেইল করলে ফলব্যাক
                localStorage.removeItem('dsbd_token');
                localStorage.removeItem('dsbd_user');
                window.location.replace('login.html?error=' + encodeURIComponent(data.message || 'Suspended.'));
                return;
            }
            
            // সাধারণ সেশন এক্সপায়ার
            if (response.status === 401) {
                localStorage.removeItem('dsbd_token');
                localStorage.removeItem('dsbd_user');
                window.location.replace('login.html?error=' + encodeURIComponent(data.message || 'Session expired.'));
            }
        }
    } catch (err) {
        console.error('Auth verification failed:', err);
    }
});