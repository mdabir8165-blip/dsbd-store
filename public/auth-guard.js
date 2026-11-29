(() => {
    "use strict";
    const API_URL = "https://dsbd-store.onrender.com";
    const token = localStorage.getItem("dsbd_token");

    if (!token) return;

    fetch(`${API_URL}/api/auth/verify`, {
        method: "GET",
        headers: { "Authorization": `Bearer ${token}` },
        cache: "no-store"
    })
    .then(async (response) => {
        if (response.status === 403) {
            const data = await response.json();
            
            // 🆕 কনসোল লগ
            console.log("1. Backend Response Data:", data);

            if (data.code === "ACCOUNT_SUSPENDED" || data.status === "suspended") {
                const msg = encodeURIComponent(data.message || 'Account Suspended.');
                const end = encodeURIComponent(data.suspensionEnd || 'null');
                const ref = encodeURIComponent(data.suspensionReference || 'none');
                
                // 🆕 কনসোল লগ
                console.log("2. Data to be sent in URL:", { msg, end, ref });
                
                localStorage.removeItem("dsbd_token");
                localStorage.removeItem("dsbd_user");
                
                window.location.replace(`login.html?error=${msg}&end=${end}&ref=${ref}`);
                return;
            }
        }

        if (response.status === 401) {
            localStorage.removeItem("dsbd_token");
            localStorage.removeItem("dsbd_user");
            window.location.replace("login.html");
        }
    })
    .catch((err) => {
        console.error("Auth verification failed:", err);
    });
})();