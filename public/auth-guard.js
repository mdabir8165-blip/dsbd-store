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
                // ১. টিকিট তৈরি করা
                const ticketRes = await fetch(`${API_URL}/api/auth/suspension-notice`, {
                    method: 'POST',
                    headers: { 'Authorization': `Bearer ${token}` }
                });
                
                let ticket = '';
                if (ticketRes.ok) {
                    const ticketData = await ticketRes.json();
                    ticket = ticketData.ticket;
                }

                // ২. টোকেন ক্লিয়ার করা
                localStorage.removeItem('dsbd_token');
                localStorage.removeItem('dsbd_user');
                
                // ৩. লগইনে পাঠানো
                if (ticket) {
                    window.location.replace(`login.html?notice=${encodeURIComponent(ticket)}`);
                } else {
                    window.location.replace('login.html?error=Suspended. Please contact support.');
                }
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