document.addEventListener('DOMContentLoaded', async () => {
    const token = localStorage.getItem('dsbd_token');
    const API_URL = 'https://dsbd-store.onrender.com';

    if (token) {
        try {
            const response = await fetch(`${API_URL}/api/auth/verify`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });

            if (!response.ok) {
                const data = await response.json();
                
                if (response.status === 403 || response.status === 401) {
                    // ডাটা রিড করা
                    const errorMsg = data.message || "Session expired or account suspended.";
                    const ref = data.suspensionReference || '';
                    const end = data.suspensionEnd || '';

                    // টোকেন ক্লিয়ার করা
                    localStorage.clear();
                    sessionStorage.clear();
                    
                    // 🆕 সম্পূর্ণ ডাটা URL-এ পাস করা
                    let redirectUrl = `login.html?error=${encodeURIComponent(errorMsg)}`;
                    if (ref) redirectUrl += `&ref=${encodeURIComponent(ref)}`;
                    if (end) redirectUrl += `&end=${encodeURIComponent(end)}`;
                    
                    window.location.href = redirectUrl;
                }
            }
        } catch (err) {
            console.error("Auth check failed", err);
        }
    }
});