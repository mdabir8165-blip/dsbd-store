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
                    localStorage.clear();
                    sessionStorage.clear();
                    
                    const errorMsg = data.message || "Session expired or account suspended.";
                    let redirectUrl = `login.html?error=${encodeURIComponent(errorMsg)}`;
                    
                    // 🆕 লিংক থাকলে সেটাও পাঠাও
                    if (data.policyLink) {
                        redirectUrl += `&link=${encodeURIComponent(data.policyLink)}`;
                    }
                    
                    window.location.href = redirectUrl;
                }
            }
        } catch (err) {
            console.error("Auth check failed", err);
        }
    }
});