(() => {
    "use strict";
    if (window.__authGuardRunning) return;
    window.__authGuardRunning = true;

    const LOGIN_PAGE = "login.html";

    async function verifyAuth() {
        const token = localStorage.getItem("dsbd_token");
        if (!token) return;

        try {
            const response = await fetch("https://dsbd-store.onrender.com/api/auth/verify", {
                method: "GET",
                headers: { "Authorization": `Bearer ${token}` },
                cache: "no-store"
            });

            if (response.status === 403) {
                let data = {};
                try { data = await response.json(); } catch (_) {}
                
                if (data.code === "ACCOUNT_SUSPENDED" || data.status === "suspended") {
                    logoutAndRedirect();
                    return;
                }
            }

            if (response.status === 401) {
                logoutAndRedirect();
            }
        } catch (error) {
            console.error("Auth verification failed:", error);
        }
    }

    function logoutAndRedirect() {
        if (window.__forcedLogout) return;
        window.__forcedLogout = true;

        // শুধু টোকেন এবং ইউজার ডাটা রিমুভ করো
        localStorage.removeItem("dsbd_token");
        localStorage.removeItem("dsbd_user");
        
        // লগইন পেজে পাঠাও (কোনো প্যারামিটার ছাড়া)
        window.location.replace(LOGIN_PAGE);
    }

    verifyAuth();
})();