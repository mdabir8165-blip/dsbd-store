(() => {
    "use strict";
    if (window.__authGuardRunning) return;
    window.__authGuardRunning = true;

    const API_URL = "https://dsbd-store.onrender.com";

    async function verifyAuth() {
        const token = localStorage.getItem("dsbd_token");
        if (!token) return;

        try {
            const response = await fetch(`${API_URL}/api/auth/verify`, {
                method: "GET",
                headers: { "Authorization": `Bearer ${token}` },
                cache: "no-store"
            });

            if (response.status === 403 || response.status === 401) {
                logoutAndRedirect();
            }
        } catch (error) {
            console.error("Auth verification failed:", error);
        }
    }

    function logoutAndRedirect() {
        if (window.__forcedLogout) return;
        window.__forcedLogout = true;

        // টোকেন ক্লিয়ার করা
        localStorage.removeItem("dsbd_token");
        localStorage.removeItem("dsbd_user");
        
        // লগইন পেজে পাঠানো (কোনো প্যারামিটার ছাড়া)
        window.location.replace("login.html");
    }

    verifyAuth();
})();