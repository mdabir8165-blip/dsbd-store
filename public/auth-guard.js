// 🆕 পেজ লোড হওয়া মাত্রই ইউজারের স্ট্যাটাস চেক করা
document.addEventListener('DOMContentLoaded', async () => {
    const token = localStorage.getItem('dsbd_token');
    const API_URL = 'https://dsbd-store.onrender.com';

    // যদি ইউজার লগইন করা থাকে
    if (token) {
        try {
            // আমরা /api/auth/verify ব্যবহার করবো, যা প্রতিবার টোকেন চেক করে
            const response = await fetch(`${API_URL}/api/auth/verify`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });

            if (!response.ok) {
                const data = await response.json();
                
                // যদি সাসপেন্ড বা ব্যান হয়, অথবা টোকেন এক্সপায়ার হয়ে যায়
                if (response.status === 403 || response.status === 401) {
                    localStorage.clear();
                    sessionStorage.clear();
                    
                    const errorMsg = data.message || "Session expired or account suspended.";
                    window.location.href = `login.html?error=${encodeURIComponent(errorMsg)}`;
                }
            }
        } catch (err) {
            console.error("Auth check failed", err);
        }
    }
});