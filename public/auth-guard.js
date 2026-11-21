// 🆕 গ্লোবাল ফেচ ইন্টারসেপ্টর (সাসপেন্ড বা সেশন এক্সপায়ার হলে অটো লগআউট)
const originalFetch = window.fetch;
window.fetch = async function(...args) {
    const response = await originalFetch.apply(this, args);
    
    // 401 (Unauthorized) অথবা 403 (Forbidden) চেক
    if (response.status === 401 || response.status === 403) {
        try {
            // রেসপন্স ক্লোন করে JSON রিড করা
            const data = await response.clone().json();
            
            // যদি সাসপেন্ড বা ব্যান হয়
            if (data.status === 'suspended' || data.status === 'banned' || (data.message && data.message.includes('Suspended'))) {
                localStorage.clear();
                sessionStorage.clear();
                const msg = encodeURIComponent(data.message || "Your account has been suspended.");
                window.location.href = `login.html?error=${msg}`;
                return response;
            }
            
            // যদি টোকেন এক্সপায়ার হয়ে যায় বা টোকেন না থাকে
            if (response.status === 401) {
                localStorage.clear();
                sessionStorage.clear();
                window.location.href = `login.html?error=Session expired. Please login again.`;
            }
        } catch (e) {
            // যদি JSON না হয়, তবে শুধু 401 হলেই লগআউট করবে
            if (response.status === 401) {
                localStorage.clear();
                sessionStorage.clear();
                window.location.href = `login.html?error=Session expired. Please login again.`;
            }
        }
    }
    return response;
};