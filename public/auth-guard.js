// 🆕 গ্লোবাল ফেচ ইন্টারসেপ্টর (সাসপেন্ড হলে অটো লগআউট)
const originalFetch = window.fetch;
window.fetch = async function(...args) {
    const response = await originalFetch.apply(this, args);
    
    if (response.status === 403) {
        try {
            const data = await response.clone().json();
            if (data.status === 'suspended' || data.status === 'banned') {
                localStorage.clear();
                sessionStorage.clear();
                // সাসপেন্ড মেসেজটা URL এন্কোড করে লগইন পেজে পাঠানো
                const msg = encodeURIComponent(data.message + (data.until ? ` (Until: ${data.until})` : ''));
                window.location.href = `login.html?error=${msg}`;
            }
        } catch (e) {
            // যদি JSON না হয়, ইগনোর করো
        }
    }
    return response;
};